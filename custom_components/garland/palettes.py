"""Saved palettes, shared by every Garland in the house."""
from __future__ import annotations

import copy
from collections.abc import Callable

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.storage import Store

from .const import DOMAIN, FIRST_PRESETS, PRESET_PALETTES

STORAGE_VERSION = 1
MAX_NAME = 40


class PaletteStore:
    """Named palettes (name, icon, colours), kept in .storage/garland.palettes."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.palettes")
        self._palettes: list[dict] = []
        self._listeners: list[Callable[[], None]] = []
        self._seeded: list[str] = []

    async def async_load(self) -> None:
        data = await self._store.async_load()
        if data is None:
            self._palettes = copy.deepcopy(PRESET_PALETTES)
            self._seeded = [p["name"] for p in PRESET_PALETTES]
            await self._async_write()
            return
        self._palettes = data.get("palettes", [])
        self._seeded = list(data.get("seeded", FIRST_PRESETS))
        # palettes added in a later version join once; ones you deleted or renamed stay gone
        new = [p for p in PRESET_PALETTES if p["name"] not in self._seeded]
        if new:
            for preset in new:
                self._seeded.append(preset["name"])
                if preset["name"] not in self.names:
                    self._palettes.append(copy.deepcopy(preset))
            await self._async_write()

    async def _async_write(self) -> None:
        await self._store.async_save({"palettes": self._palettes, "seeded": self._seeded})

    @property
    def palettes(self) -> list[dict]:
        return copy.deepcopy(self._palettes)

    @property
    def names(self) -> list[str]:
        return [p["name"] for p in self._palettes]

    def get(self, name: str) -> dict | None:
        return next((copy.deepcopy(p) for p in self._palettes if p["name"] == name), None)

    def require(self, name: str) -> dict:
        palette = self.get(name)
        if palette is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="palette_not_found",
                translation_placeholders={"name": name},
            )
        return palette

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    async def _async_changed(self) -> None:
        await self._async_write()
        for listener in list(self._listeners):
            listener()

    async def async_save(self, name: str, colors: list[list[float]], icon: str | None = None,
                         style: str | None = None) -> None:
        """Save a palette, with the gradient style it was made with; an existing one is overwritten (its icon kept)."""
        name = _clean_name(name)
        existing = next((p for p in self._palettes if p["name"] == name), None)
        if existing:
            existing["colors"] = colors
            if icon:
                existing["icon"] = icon
            if style:
                existing["style"] = style
        else:
            self._palettes.append({"name": name, "icon": icon or "", "colors": colors, **({"style": style} if style else {})})
        await self._async_changed()

    async def async_rename(self, name: str, new_name: str) -> None:
        palette = next((p for p in self._palettes if p["name"] == name), None)
        if palette is None:
            self.require(name)
        new_name = _clean_name(new_name)
        if new_name != name and new_name in self.names:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="palette_exists",
                translation_placeholders={"name": new_name},
            )
        palette["name"] = new_name
        await self._async_changed()

    async def async_delete(self, name: str) -> None:
        self.require(name)
        self._palettes = [p for p in self._palettes if p["name"] != name]
        await self._async_changed()


def _clean_name(name: str) -> str:
    name = " ".join(str(name).split())[:MAX_NAME]
    if not name:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="palette_name_empty")
    return name
