"""The tree as one light: on/off and brightness of the string, and its look as the light's effect.

The look is a palette (standing still, or slowly drifting), your own colours, or a lamp effect. A scene with just
this light brings back all of it: on or off, brightness, colours, style and effect.
"""
from __future__ import annotations

import asyncio
from typing import Any

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_EFFECT,
    ATTR_TRANSITION,
    EFFECT_OFF,
    ColorMode,
    LightEntity,
    LightEntityFeature,
)
from homeassistant.const import STATE_ON, STATE_UNAVAILABLE
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_state_change_event

from . import GarlandConfigEntry
from .const import EFFECT_NONE, LAMP_EFFECTS
from .entity import GarlandEntity

# a lamp effect may set its own brightness when it starts; the brightness asked for is set again after this
REASSERT_AFTER = 3


async def async_setup_entry(hass: HomeAssistant, entry: GarlandConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    async_add_entities([GarlandLight(entry.runtime_data, "garland")])


class GarlandLight(GarlandEntity, LightEntity):
    _attr_color_mode = ColorMode.BRIGHTNESS
    _attr_supported_color_modes = {ColorMode.BRIGHTNESS}
    _attr_supported_features = LightEntityFeature.EFFECT | LightEntityFeature.TRANSITION

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(
            async_track_state_change_event(self.hass, [self.controller.light_id], self._lamp_changed)
        )

    @callback
    def _lamp_changed(self, _event: Event[EventStateChangedData]) -> None:
        self.async_write_ha_state()

    @property
    def _lamp(self):
        return self.hass.states.get(self.controller.light_id)

    @property
    def available(self) -> bool:
        lamp = self._lamp
        return lamp is not None and lamp.state != STATE_UNAVAILABLE

    @property
    def is_on(self) -> bool:
        lamp = self._lamp
        return lamp is not None and lamp.state == STATE_ON

    @property
    def brightness(self) -> int | None:
        lamp = self._lamp
        return lamp.attributes.get(ATTR_BRIGHTNESS) if lamp is not None and lamp.state == STATE_ON else None

    @property
    def effect_list(self) -> list[str]:
        return self.controller.looks()

    @property
    def effect(self) -> str:
        return self.controller.look

    async def async_turn_on(self, **kwargs: Any) -> None:
        data = {k: kwargs[k] for k in (ATTR_BRIGHTNESS, ATTR_TRANSITION) if k in kwargs}
        await self.controller.async_lamp("turn_on", **data)
        look = kwargs.get(ATTR_EFFECT)
        if look is None:
            return
        pct = round(kwargs[ATTR_BRIGHTNESS] / 255 * 100) if ATTR_BRIGHTNESS in kwargs else None
        if look == EFFECT_OFF:
            await self.controller.async_set_effect(EFFECT_NONE)
            return
        await self.controller.async_apply_look(look, brightness=pct)
        if look in LAMP_EFFECTS and ATTR_BRIGHTNESS in kwargs:
            self.hass.async_create_task(self._reassert(kwargs[ATTR_BRIGHTNESS]))

    async def _reassert(self, brightness: int) -> None:
        await asyncio.sleep(REASSERT_AFTER)
        if self.is_on and self.controller.lamp_effect_active:
            await self.controller.async_lamp("turn_on", brightness=brightness)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self.controller.async_lamp("turn_off", **{k: kwargs[k] for k in (ATTR_TRANSITION,) if k in kwargs})
