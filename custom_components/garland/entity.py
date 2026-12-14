"""Common base: every Garland entity sits on the string light's own device."""
from __future__ import annotations

from homeassistant.helpers.device import async_entity_id_to_device
from homeassistant.helpers.entity import Entity

from .controller import GarlandController


class GarlandEntity(Entity):
    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, controller: GarlandController, key: str) -> None:
        self.controller = controller
        self._attr_translation_key = key
        self._attr_unique_id = f"{controller.entry.unique_id or controller.entry.entry_id}_{key}"
        self.device_entry = async_entity_id_to_device(controller.hass, controller.light_id)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self.controller.async_add_listener(self.async_write_ha_state))
