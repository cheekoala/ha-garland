"""Effect, gradient style and palette as select entities (usable in scenes)."""
from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import GarlandConfigEntry
from .const import EFFECTS, STYLES
from .entity import GarlandEntity


async def async_setup_entry(hass: HomeAssistant, entry: GarlandConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    c = entry.runtime_data
    async_add_entities([EffectSelect(c, "effect"), StyleSelect(c, "gradient_style"), PaletteSelect(c, "palette")])


class EffectSelect(GarlandEntity, SelectEntity):
    _attr_options = EFFECTS

    @property
    def current_option(self) -> str:
        return self.controller.effect

    async def async_select_option(self, option: str) -> None:
        await self.controller.async_set_effect(option)


class StyleSelect(GarlandEntity, SelectEntity):
    _attr_options = STYLES

    @property
    def current_option(self) -> str:
        return self.controller.style

    async def async_select_option(self, option: str) -> None:
        await self.controller.async_set_style(option)


class PaletteSelect(GarlandEntity, SelectEntity):
    """Choosing a palette here keeps a running effect (so a scene may set both)."""

    @property
    def options(self) -> list[str]:
        return self.controller.palettes.names

    @property
    def current_option(self) -> str | None:
        p = self.controller.palette
        return p if p in self.controller.palettes.names else None

    async def async_select_option(self, option: str) -> None:
        await self.controller.async_apply_palette(option, keep_effect=True)
