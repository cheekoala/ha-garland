"""The colours on the string, with everything the card needs as attributes."""
from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import GarlandConfigEntry
from .colors import hs_to_hex
from .entity import GarlandEntity


async def async_setup_entry(hass: HomeAssistant, entry: GarlandConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    async_add_entities([ColoursSensor(entry.runtime_data, "colors")])


class ColoursSensor(GarlandEntity, SensorEntity):
    """State: the colours as hex codes, e.g. '#ff0000,#ffaa00,...'."""

    _unrecorded_attributes = frozenset({"palettes", "effect_settings", "hs_colors", "light", "colour_count"})

    @property
    def native_value(self) -> str:
        return ",".join(hs_to_hex(c) for c in self.controller.colors)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return self.controller.as_dict()
