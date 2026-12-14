"""One Garland: remembers what the string should show and sends it to the lamp."""
from __future__ import annotations

import asyncio
import copy
import logging
import random
import time
from collections.abc import Callable
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_ON
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store

from . import protocol
from .const import (
    CALM_EFFECTS,
    COLOUR_COUNT,
    CONF_LIGHT,
    DEBOUNCE,
    DEFAULT_ROTATE_SPEED,
    DEFAULT_SPEED,
    DOMAIN,
    DRIFT_SUFFIX,
    EFFECT_NONE,
    EFFECT_SLOW_ROTATE,
    EFFECTS,
    EFFECTS_WITHOUT_COLOUR,
    FRAME_GAP,
    LAMP_EFFECTS,
    LOOK_OWN,
    LOOK_OWN_DRIFT,
    STYLES,
    ZHA_CLUSTER,
    ZHA_ENDPOINT,
    ZHA_MANUFACTURER,
)
from .palettes import PaletteStore

_LOGGER = logging.getLogger(__name__)
STORAGE_VERSION = 1


class GarlandController:
    """State, persistence and sending for one string light."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, palettes: PaletteStore) -> None:
        self.hass = hass
        self.entry = entry
        self.palettes = palettes
        # the light is stored by its registry id, so renaming its entity ID doesn't break anything
        self.light_id: str = er.async_resolve_entity_id(er.async_get(hass), entry.data[CONF_LIGHT]) or entry.data[CONF_LIGHT]
        self._store: Store[dict] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}")
        self.colors: list[list[float]] = copy.deepcopy(protocol.DEFAULT_COLOURS)
        self.style = "linear"
        self.effect = EFFECT_NONE
        self.palette: str | None = "Rainbow"
        self.effect_settings: dict[str, dict[str, Any]] = {}
        self._listeners: list[Callable[[], None]] = []
        self._unsubs: list[CALLBACK_TYPE] = []
        self._lock = asyncio.Lock()
        self._push_handle: asyncio.TimerHandle | None = None
        self._push_kinds: set[str] = set()
        self._push_extra: dict[str, Any] = {}
        self._rotate_task: asyncio.Task | None = None
        self.last_error: str | None = None

    # ------------------------------------------------------------ life cycle
    async def async_setup(self) -> None:
        data = await self._store.async_load() or {}
        self.colors = data.get("colors") or self.colors
        self.style = data.get("style") if data.get("style") in STYLES else self.style
        self.effect = data.get("effect") if data.get("effect") in EFFECTS else self.effect
        self.palette = data.get("palette", self.palette)
        self.effect_settings = data.get("effect_settings") or {}
        self._unsubs.append(
            async_track_state_change_event(self.hass, [self.light_id], self._light_changed)
        )
        self._unsubs.append(self.palettes.async_add_listener(self._palettes_changed))
        # after a restart: show what it showed before, once Home Assistant (and ZHA) is up
        self._unsubs.append(async_at_started(self.hass, self._started))

    async def async_unload(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._push_handle:
            self._push_handle.cancel()
        await self._stop_rotate()
        await self._store.async_save(self._data())

    @callback
    def _started(self, _hass: HomeAssistant) -> None:
        if self.light_is_on:
            self._schedule_push("on")

    @callback
    def _light_changed(self, event: Event[EventStateChangedData]) -> None:
        old, new = event.data["old_state"], event.data["new_state"]
        if new is not None and new.state == STATE_ON and (old is None or old.state != STATE_ON):
            self._schedule_push("on")
        elif new is None or new.state != STATE_ON:
            self.hass.async_create_task(self._stop_rotate())

    @callback
    def _palettes_changed(self) -> None:
        if self.palette is not None and self.palette not in self.palettes.names:
            self.palette = None
            self._save()
        self._notify()

    # ------------------------------------------------------------ what entities and the card read
    @property
    def light_is_on(self) -> bool:
        state = self.hass.states.get(self.light_id)
        return state is not None and state.state == STATE_ON

    @property
    def lamp_effect_active(self) -> bool:
        return self.effect in LAMP_EFFECTS

    def setting(self, effect: str) -> dict[str, Any]:
        default_speed = DEFAULT_ROTATE_SPEED if effect == EFFECT_SLOW_ROTATE else DEFAULT_SPEED
        conf = self.effect_settings.get(effect, {})
        return {"speed": conf.get("speed", default_speed), "color": conf.get("color")}

    @property
    def current_speed(self) -> float | None:
        return None if self.effect == EFFECT_NONE else self.setting(self.effect)["speed"]

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    @callback
    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()

    def _data(self) -> dict[str, Any]:
        return {
            "colors": self.colors, "style": self.style, "effect": self.effect,
            "palette": self.palette, "effect_settings": self.effect_settings,
        }

    def _save(self) -> None:
        self._store.async_delay_save(self._data, 1)

    def _changed(self, kind: str, **extra: Any) -> None:
        self._save()
        self._notify()
        self._schedule_push(kind, **extra)

    # ------------------------------------------------------------ changes (entities, services, card)
    async def async_set_colors(
        self,
        colors: list[list[float]],
        *,
        style: str | None = None,
        palette: str | None = None,
        stop_lamp_effect: bool = True,
        transition: float | None = None,
        brightness: float | None = None,
    ) -> None:
        """New colours. A running lamp effect stops (like the Hue app), unless told not to."""
        self.colors = [list(c) for c in colors][:9]
        self.palette = palette
        if style is not None:
            self.style = style
        if stop_lamp_effect and self.lamp_effect_active:
            self.effect = EFFECT_NONE
            self._changed("effect", transition=transition, brightness=brightness)
        else:
            self._changed("colors", transition=transition, brightness=brightness)

    @callback
    def set_palette_label(self, name: str | None) -> None:
        """Which saved palette is showing (after saving or renaming); nothing is sent."""
        self.palette = name
        self._save()
        self._notify()

    async def async_apply_palette(self, name: str, *, keep_effect: bool = False) -> None:
        palette = self.palettes.require(name)
        await self.async_set_colors(palette["colors"], palette=name, style=palette.get("style"),
                                    stop_lamp_effect=not keep_effect)

    # ------------------------------------------------------------ looks (the effect list of Garland's light)
    def looks(self) -> list[str]:
        out = [LOOK_OWN, LOOK_OWN_DRIFT]
        for name in self.palettes.names:
            out += [name, name + DRIFT_SUFFIX]
        return out + LAMP_EFFECTS

    @property
    def look(self) -> str:
        if self.lamp_effect_active:
            return self.effect
        drift = self.effect == EFFECT_SLOW_ROTATE
        if self.palette in self.palettes.names:
            return self.palette + (DRIFT_SUFFIX if drift else "")
        return LOOK_OWN_DRIFT if drift else LOOK_OWN

    async def async_apply_look(self, look: str, *, brightness: float | None = None) -> None:
        """A palette (standing still or drifting), your own colours, or a lamp effect: all in one go."""
        if look in LAMP_EFFECTS:
            await self.async_set_effect(look, brightness=brightness)
            return
        drift = look == LOOK_OWN_DRIFT or look.endswith(DRIFT_SUFFIX)
        base = look[: -len(DRIFT_SUFFIX)] if look.endswith(DRIFT_SUFFIX) else look
        if base not in (LOOK_OWN, LOOK_OWN_DRIFT):
            palette = self.palettes.require(base)
            self.colors = [list(c) for c in palette["colors"]][:9]
            self.palette = palette["name"]
            if palette.get("style") in STYLES:
                self.style = palette["style"]
        self.effect = EFFECT_SLOW_ROTATE if drift else EFFECT_NONE
        self._changed("effect", brightness=brightness)

    async def async_lamp(self, service: str, **data: Any) -> None:
        """Switch or dim the string light itself."""
        await self.hass.services.async_call("light", service, {"entity_id": self.light_id, **data}, blocking=True)

    async def async_set_style(self, style: str) -> None:
        if style not in STYLES:
            raise ServiceValidationError(f"Unknown style: {style}")
        self.style = style
        self._changed("style")

    async def async_set_effect(
        self,
        effect: str,
        *,
        speed: float | None = None,
        color: list[float] | None | type[...] = ...,
        brightness: float | None = None,
    ) -> None:
        if effect not in EFFECTS:
            raise ServiceValidationError(f"Unknown effect: {effect}")
        if effect != EFFECT_NONE and (speed is not None or color is not ...):
            conf = self.effect_settings.setdefault(effect, {})
            if speed is not None:
                conf["speed"] = round(float(speed), 1)
            if color is not ... and effect not in EFFECTS_WITHOUT_COLOUR:
                conf["color"] = color
        self.effect = effect
        self._changed("effect", brightness=brightness)

    async def async_set_effect_options(
        self, *, speed: float | None = None, color: list[float] | None | type[...] = ...
    ) -> None:
        """Speed and/or colour of the effect that is running now."""
        if self.effect == EFFECT_NONE:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_effect")
        conf = self.effect_settings.setdefault(self.effect, {})
        if speed is not None:
            conf["speed"] = round(float(speed), 1)
        if color is not ... and self.effect not in EFFECTS_WITHOUT_COLOUR:
            conf["color"] = color
        self._changed("settings")

    async def async_surprise(self, brightness: float | None = None) -> dict[str, Any]:
        """A calm random show: another saved palette, a quiet effect at the slow end of its range."""
        current = [list(map(float, c)) for c in self.colors]
        candidates = [p for p in self.palettes.palettes
                      if [list(map(float, c)) for c in p["colors"]] != current] or self.palettes.palettes
        palette = random.choice(candidates) if candidates else None
        effect = random.choice([e for e in CALM_EFFECTS if e != self.effect])
        speed = random.randint(0, 15)  # the calm end of the safe speed range
        tinted = effect not in EFFECTS_WITHOUT_COLOUR and random.random() < 0.5 and palette
        color = list(random.choice(palette["colors"])) if tinted else None
        if palette:
            self.colors, self.palette = [list(c) for c in palette["colors"]], palette["name"]
        self.effect_settings[effect] = {"speed": speed, "color": color}
        self.effect = effect
        self._changed("effect")
        if brightness and self.light_is_on:
            # effects reset the brightness when they start, so set it afterwards
            await asyncio.sleep(3)
            await self.async_lamp("turn_on", brightness_pct=brightness)
        return {"palette": palette["name"] if palette else None, "effect": effect, "speed": speed, "color": color}

    # ------------------------------------------------------------ sending
    @callback
    def _schedule_push(self, kind: str, **extra: Any) -> None:
        """Like the old 'Festavia live' automation: collect quick changes, then send once."""
        self._push_kinds.add(kind)
        self._push_extra.update({k: v for k, v in extra.items() if v is not None})
        if self._push_handle:
            self._push_handle.cancel()
        self._push_handle = self.hass.loop.call_later(
            DEBOUNCE, lambda: self.hass.async_create_task(self._push(), eager_start=True)
        )

    async def _push(self) -> None:
        self._push_handle = None
        kinds, extra = self._push_kinds, self._push_extra
        self._push_kinds, self._push_extra = set(), {}
        if not self.light_is_on:
            return
        # colours and style only matter without a lamp effect (a scene may set both at once)
        if kinds <= {"colors", "style"} and self.lamp_effect_active:
            return
        if self.effect == EFFECT_SLOW_ROTATE:
            await self._start_rotate()
            return
        await self._stop_rotate()
        conf = self.setting(self.effect)
        frames = protocol.build_frames(
            self.colors,
            self.style,
            self.effect,
            conf["speed"],
            conf["color"] if self.effect not in EFFECTS_WITHOUT_COLOUR else None,
            extra.get("transition", 0.4),
            extra.get("brightness", 0) or 0,
            0,
            stop_effect=bool(kinds & {"on", "effect"}),
        )
        await self._send(frames)

    async def _start_rotate(self) -> None:
        await self._stop_rotate()
        self._rotate_task = self.entry.async_create_background_task(
            self.hass, self._rotate(), f"{DOMAIN} slow rotate {self.light_id}"
        )

    async def _stop_rotate(self) -> None:
        task, self._rotate_task = self._rotate_task, None
        if task and not task.done() and task is not asyncio.current_task():
            task.cancel()

    async def _rotate(self) -> None:
        """Slide the colours one place along the string; each step fades (up to 25.6 s), then holds."""
        start = int(time.time() / 60)
        step_no = 0
        while self.light_is_on and self.effect == EFFECT_SLOW_ROTATE:
            step = protocol.slow_rotate_step(self.setting(EFFECT_SLOW_ROTATE)["speed"])
            frames = protocol.build_frames(
                self.colors, self.style, EFFECT_NONE, transition=step,
                offset=start + step_no, stop_effect=step_no == 0,
            )
            await self._send(frames)
            step_no += 1
            await asyncio.sleep(step)

    def _ieee(self) -> str:
        entity = er.async_get(self.hass).async_get(self.light_id)
        device = dr.async_get(self.hass).async_get(entity.device_id) if entity and entity.device_id else None
        ieee = next((i[1] for i in (device.identifiers if device else ()) if i[0] == "zha"), None)
        if not ieee:
            raise HomeAssistantError(f"{self.light_id} is not a ZHA device")
        return ieee

    async def _send(self, frames: list[bytes]) -> None:
        async with self._lock:
            try:
                ieee = self._ieee()
                for frame in frames:
                    await self.hass.services.async_call(
                        "zha",
                        "issue_zigbee_cluster_command",
                        {
                            "ieee": ieee,
                            "endpoint_id": ZHA_ENDPOINT,
                            "cluster_id": ZHA_CLUSTER,
                            "cluster_type": "in",
                            "command": 0,
                            "command_type": "server",
                            "manufacturer": ZHA_MANUFACTURER,
                            "params": {"data": protocol.to_hex(frame)},
                        },
                        blocking=True,
                    )
                    await asyncio.sleep(FRAME_GAP)
                self.last_error = None
            except (HomeAssistantError, ValueError) as err:
                self.last_error = str(err)
                _LOGGER.warning("Could not send to %s: %s", self.light_id, err)

    # ------------------------------------------------------------ for the card and the sensor
    def as_dict(self) -> dict[str, Any]:
        return {
            "light": self.light_id,
            "hs_colors": self.colors,
            "style": self.style,
            "effect": self.effect,
            "palette": self.palette,
            "effect_settings": {e: self.setting(e) for e in EFFECTS if e != EFFECT_NONE},
            "palettes": self.palettes.palettes,
            "colour_count": COLOUR_COUNT,
        }
