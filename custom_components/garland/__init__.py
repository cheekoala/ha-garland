"""Garland: palettes, effects and slow colour drift for Hue string lights on ZHA."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import ATTR_ENTITY_ID, Platform
from homeassistant.core import Event, HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import ConfigEntryNotReady, ServiceValidationError
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.typing import ConfigType
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.loader import async_get_integration

from .colors import colour_list, optional_colour
from .const import CARD_FILE, CONF_LIGHT, DOMAIN, EFFECTS, FRONTEND_URL, STYLES
from .controller import GarlandController
from .palettes import PaletteStore

_LOGGER = logging.getLogger(__name__)
PLATFORMS = [Platform.LIGHT, Platform.NUMBER, Platform.SELECT, Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type GarlandConfigEntry = ConfigEntry[GarlandController]

ENTITIES = vol.All(cv.ensure_list, [cv.entity_id])
PERCENT = vol.All(vol.Coerce(float), vol.Range(min=0, max=100))
BRIGHTNESS = vol.All(vol.Coerce(float), vol.Range(min=1, max=100))
SCHEMAS = {
    "set_colors": vol.Schema({
        vol.Required(ATTR_ENTITY_ID): ENTITIES,
        vol.Required("colors"): colour_list,
        vol.Optional("style"): vol.In(STYLES),
        vol.Optional("transition"): vol.All(vol.Coerce(float), vol.Range(min=0, max=25.6)),
        vol.Optional("brightness"): BRIGHTNESS,
        vol.Optional("keep_effect", default=False): cv.boolean,
    }),
    "set_effect": vol.Schema({
        vol.Required(ATTR_ENTITY_ID): ENTITIES,
        vol.Required("effect"): vol.In(EFFECTS),
        vol.Optional("speed"): PERCENT,
        vol.Optional("color"): optional_colour,
        vol.Optional("brightness"): BRIGHTNESS,
    }),
    "apply_palette": vol.Schema({
        vol.Required(ATTR_ENTITY_ID): ENTITIES,
        vol.Required("palette"): cv.string,
        vol.Optional("keep_effect", default=False): cv.boolean,
    }),
    "save_palette": vol.Schema({
        vol.Optional(ATTR_ENTITY_ID): ENTITIES,
        vol.Required("name"): cv.string,
        vol.Optional("colors"): colour_list,
        vol.Optional("icon"): cv.icon,
        vol.Optional("style"): vol.In(STYLES),
    }),
    "rename_palette": vol.Schema({vol.Required("palette"): cv.string, vol.Required("new_name"): cv.string}),
    "delete_palette": vol.Schema({vol.Required("palette"): cv.string}),
    "surprise": vol.Schema({vol.Required(ATTR_ENTITY_ID): ENTITIES, vol.Optional("brightness"): BRIGHTNESS}),
}


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Palettes, actions and the card: once for all Garlands."""
    palettes = PaletteStore(hass)
    await palettes.async_load()
    hass.data[DOMAIN] = palettes
    _register_services(hass, palettes)
    if "http" in hass.config.components and "lovelace" in hass.config.components:
        await _register_card(hass)
    return True


async def _register_card(hass: HomeAssistant) -> None:
    """Serve the card and its pictures, and make sure dashboards load it."""
    integration = await async_get_integration(hass, DOMAIN)
    path = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths([StaticPathConfig(FRONTEND_URL, str(path), True)])
    # the version in the URL makes browsers fetch the new card after an update
    url = f"{FRONTEND_URL}/{CARD_FILE}?v={integration.version}"
    if not await _async_ensure_resource(hass, url):
        # dashboards in YAML mode: resources can't be managed, use the frontend's extra modules
        add_extra_js_url(hass, url)


def _resources(hass: HomeAssistant) -> Any:
    """Lovelace's resource collection when it is stored in the UI, else None (YAML mode)."""
    lovelace = hass.data.get(LOVELACE_DATA)
    resources = getattr(lovelace, "resources", None)
    return resources if resources is not None and hasattr(resources, "async_create_item") else None


async def _async_ensure_resource(hass: HomeAssistant, url: str) -> bool:
    """One dashboard resource for the card, with the current version; True if managed this way."""
    resources = _resources(hass)
    if resources is None:
        return False
    if not resources.loaded:
        await resources.async_load()
        resources.loaded = True
    base = url.split("?")[0]
    for item in resources.async_items():
        if str(item.get("url", "")).split("?")[0] == base:
            if item.get("url") != url or item.get("type") != "module":
                await resources.async_update_item(item["id"], {"res_type": "module", "url": url})
            return True
    await resources.async_create_item({"res_type": "module", "url": url})
    _LOGGER.info("Added %s to your dashboard resources", url)
    return True


async def async_remove_entry(hass: HomeAssistant, entry: GarlandConfigEntry) -> None:
    """When the last Garland is removed, take the card's dashboard resource away too."""
    if any(e.entry_id != entry.entry_id for e in hass.config_entries.async_entries(DOMAIN)):
        return
    resources = _resources(hass)
    if resources is None:
        return
    if not resources.loaded:
        await resources.async_load()
        resources.loaded = True
    base = f"{FRONTEND_URL}/{CARD_FILE}"
    for item in list(resources.async_items()):
        if str(item.get("url", "")).split("?")[0] == base:
            await resources.async_delete_item(item["id"])


async def async_setup_entry(hass: HomeAssistant, entry: GarlandConfigEntry) -> bool:
    registry = er.async_get(hass)
    if not er.async_resolve_entity_id(registry, entry.data[CONF_LIGHT]):
        raise ConfigEntryNotReady(f"{entry.data[CONF_LIGHT]} is not there (yet)")
    controller = GarlandController(hass, entry, hass.data[DOMAIN])
    await controller.async_setup()
    entry.runtime_data = controller
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    @callback
    def _light_renamed(event: Event[er.EventEntityRegistryUpdatedData]) -> None:
        """The string light got a new entity ID: start again with the new one."""
        if event.data["action"] == "update" and "entity_id" in event.data.get("changes", {}):
            if er.async_resolve_entity_id(registry, entry.data[CONF_LIGHT]) == event.data["entity_id"]:
                hass.config_entries.async_schedule_reload(entry.entry_id)

    entry.async_on_unload(hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, _light_renamed))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: GarlandConfigEntry) -> bool:
    if unloaded := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        await entry.runtime_data.async_unload()
    return unloaded


def _controllers(hass: HomeAssistant, entity_ids: list[str]) -> list[GarlandController]:
    """The Garlands behind the given entities: the string light itself or any Garland entity."""
    registry = er.async_get(hass)
    found: list[GarlandController] = []
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        controller: GarlandController = entry.runtime_data
        for entity_id in entity_ids:
            reg = registry.async_get(entity_id)
            if entity_id == controller.light_id or (reg and reg.config_entry_id == entry.entry_id):
                if controller not in found:
                    found.append(controller)
    if not found:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="no_garland",
            translation_placeholders={"entities": ", ".join(entity_ids)},
        )
    return found


def _register_services(hass: HomeAssistant, palettes: PaletteStore) -> None:
    async def set_colors(call: ServiceCall) -> None:
        for c in _controllers(hass, call.data[ATTR_ENTITY_ID]):
            await c.async_set_colors(
                call.data["colors"], style=call.data.get("style"), palette=None,
                stop_lamp_effect=not call.data["keep_effect"],
                transition=call.data.get("transition"), brightness=call.data.get("brightness"),
            )

    async def set_effect(call: ServiceCall) -> None:
        for c in _controllers(hass, call.data[ATTR_ENTITY_ID]):
            await c.async_set_effect(
                call.data["effect"], speed=call.data.get("speed"),
                color=call.data["color"] if "color" in call.data else ...,
                brightness=call.data.get("brightness"),
            )

    async def apply_palette(call: ServiceCall) -> None:
        palettes.require(call.data["palette"])
        for c in _controllers(hass, call.data[ATTR_ENTITY_ID]):
            await c.async_apply_palette(call.data["palette"], keep_effect=call.data["keep_effect"])

    async def save_palette(call: ServiceCall) -> None:
        colors, style = call.data.get("colors"), call.data.get("style")
        if colors is None:
            if ATTR_ENTITY_ID not in call.data:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="colors_or_entity")
            controller = _controllers(hass, call.data[ATTR_ENTITY_ID])[0]
            colors, style = controller.colors, style or controller.style
        await palettes.async_save(call.data["name"], colors, call.data.get("icon"), style)
        if ATTR_ENTITY_ID in call.data and "colors" not in call.data:
            controller.set_palette_label(" ".join(call.data["name"].split()))

    async def rename_palette(call: ServiceCall) -> None:
        old, new = call.data["palette"], " ".join(call.data["new_name"].split())
        showing = [e.runtime_data for e in hass.config_entries.async_loaded_entries(DOMAIN)
                   if e.runtime_data.palette == old]
        await palettes.async_rename(old, new)
        for controller in showing:
            controller.set_palette_label(new)

    async def delete_palette(call: ServiceCall) -> None:
        await palettes.async_delete(call.data["palette"])

    async def surprise(call: ServiceCall) -> ServiceResponse:
        shows: dict[str, Any] = {}
        for c in _controllers(hass, call.data[ATTR_ENTITY_ID]):
            shows[c.light_id] = await c.async_surprise(call.data.get("brightness"))
        return shows

    for name, handler in [
        ("set_colors", set_colors), ("set_effect", set_effect), ("apply_palette", apply_palette),
        ("save_palette", save_palette), ("rename_palette", rename_palette), ("delete_palette", delete_palette),
    ]:
        hass.services.async_register(DOMAIN, name, handler, SCHEMAS[name])
    hass.services.async_register(DOMAIN, "surprise", surprise, SCHEMAS["surprise"],
                                 supports_response=SupportsResponse.OPTIONAL)
