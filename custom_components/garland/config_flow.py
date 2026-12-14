"""Pick the ZHA string light Garland should drive."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.selector import EntitySelector, EntitySelectorConfig

from .const import CONF_LIGHT, DOMAIN


class GarlandConfigFlow(ConfigFlow, domain=DOMAIN):
    """One entry per string light."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            ents = er.async_get(self.hass)
            entity = ents.async_get(user_input[CONF_LIGHT])
            device = dr.async_get(self.hass).async_get(entity.device_id) if entity and entity.device_id else None
            ieee = next((i[1] for i in (device.identifiers if device else ()) if i[0] == "zha"), None)
            if not ieee:
                errors[CONF_LIGHT] = "not_zha"
            else:
                await self.async_set_unique_id(ieee)
                self._abort_if_unique_id_configured()
                title = device.name_by_user or device.name or entity.entity_id
                return self.async_create_entry(title=title, data={CONF_LIGHT: entity.id})
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({
                vol.Required(CONF_LIGHT): EntitySelector(EntitySelectorConfig(domain="light", integration="zha")),
            }),
            errors=errors,
        )
