"""Setup, entities, actions and what gets sent to the lamp."""
from __future__ import annotations

import asyncio

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import entity_registry as er

from custom_components.garland import protocol as P
from custom_components.garland.const import DOMAIN

from .conftest import IEEE, LIGHT

PREFIX = "kerstboom"


async def settle(hass: HomeAssistant) -> None:
    await asyncio.sleep(0.05)
    await hass.async_block_till_done()


def sent(calls) -> list[str]:
    return [c.data["params"]["data"] for c in calls]


async def setup_garland(hass: HomeAssistant, light) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, unique_id=IEEE, data={"light": light.id}, title="Kerstboom")
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await settle(hass)
    return entry


async def test_config_flow(hass: HomeAssistant, light, zha_calls) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"light": LIGHT})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {"light": light.id}  # stored by registry id
    assert result["result"].unique_id == IEEE
    await settle(hass)
    # a second time for the same lamp is refused
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"light": LIGHT})
    assert result["type"] is FlowResultType.ABORT and result["reason"] == "already_configured"


async def test_config_flow_needs_zha(hass: HomeAssistant, light) -> None:
    hass.states.async_set("light.other", "on")
    er.async_get(hass).async_get_or_create("light", "hue", "x", suggested_object_id="other")
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"light": "light.other"})
    assert result["type"] is FlowResultType.FORM and result["errors"] == {"light": "not_zha"}


async def test_entities_on_the_lamps_device(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    ents = er.async_get(hass)
    ids = {e.entity_id for e in ents.entities.values() if e.platform == DOMAIN}
    assert ids == {f"light.{PREFIX}_garland", f"select.{PREFIX}_effect", f"select.{PREFIX}_gradient_style", f"select.{PREFIX}_palette",
                   f"number.{PREFIX}_effect_speed", f"sensor.{PREFIX}_colours"}
    for eid in ids:
        assert ents.async_get(eid).device_id == light.device_id
    assert hass.states.get(f"select.{PREFIX}_palette").state == "Rainbow"
    assert "Christmas" in hass.states.get(f"select.{PREFIX}_palette").attributes["options"]
    assert hass.states.get(f"sensor.{PREFIX}_colours").state.startswith("#ff0000,")
    assert hass.states.get(f"number.{PREFIX}_effect_speed").state == "unknown"


async def test_effect_then_colours(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    zha_calls.clear()
    await hass.services.async_call("select", "select_option",
                                   {"entity_id": f"select.{PREFIX}_effect", "option": "candle"}, blocking=True)
    await settle(hass)
    assert sent(zha_calls) == [P.to_hex(P.effect_frame("candle", 50))]
    call = zha_calls[0].data
    assert (call["ieee"], call["endpoint_id"], call["cluster_id"], call["manufacturer"]) == (IEEE, 11, 0xFC03, 4107)

    # speed of the running effect, via the number entity
    zha_calls.clear()
    await hass.services.async_call("number", "set_value", {"entity_id": f"number.{PREFIX}_effect_speed", "value": 10}, blocking=True)
    await settle(hass)
    assert sent(zha_calls) == [P.to_hex(P.effect_frame("candle", 10))]

    # a palette chosen via the select (as a scene does) keeps the effect: nothing is sent
    zha_calls.clear()
    await hass.services.async_call("select", "select_option", {"entity_id": f"select.{PREFIX}_palette", "option": "Ice"}, blocking=True)
    await settle(hass)
    assert sent(zha_calls) == []
    assert hass.states.get(f"select.{PREFIX}_effect").state == "candle"

    # set_colors stops the effect: stop frame + the new colours
    zha_calls.clear()
    await hass.services.async_call(DOMAIN, "set_colors", {"entity_id": LIGHT, "colors": ["#ff0000", [120, 100]]}, blocking=True)
    await settle(hass)
    assert sent(zha_calls) == [P.to_hex(P.STOP_FRAME), P.to_hex(P.gradient_frame([[0, 100], [120, 100]]))]
    assert hass.states.get(f"select.{PREFIX}_effect").state == "none"
    assert hass.states.get(f"select.{PREFIX}_palette").state == "unknown"


async def test_effect_colour_and_memory(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": f"sensor.{PREFIX}_colours", "effect": "opal",
                                                         "speed": 20, "color": "#ffaa00"}, blocking=True)
    await settle(hass)
    hs = [40.0, 100.0]
    assert sent(zha_calls)[-1] == P.to_hex(P.effect_frame("opal", 20, hs))
    # candle has no colour of its own: a colour is ignored, speed remembered per effect
    await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": LIGHT, "effect": "candle", "color": "#00ff00"}, blocking=True)
    await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": LIGHT, "effect": "opal"}, blocking=True)
    await settle(hass)
    assert sent(zha_calls)[-1] == P.to_hex(P.effect_frame("opal", 20, hs))
    attrs = hass.states.get(f"sensor.{PREFIX}_colours").attributes
    assert attrs["effect_settings"]["candle"]["color"] is None and attrs["effect_settings"]["opal"]["speed"] == 20


async def test_nothing_sent_while_off_and_resend_on(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    hass.states.async_set(LIGHT, "off")
    zha_calls.clear()
    await hass.services.async_call(DOMAIN, "apply_palette", {"entity_id": LIGHT, "palette": "Warm"}, blocking=True)
    await settle(hass)
    assert sent(zha_calls) == []
    hass.states.async_set(LIGHT, "on")
    await settle(hass)
    warm = [[20, 90], [32, 75], [12, 95], [38, 55], [26, 85]]
    assert sent(zha_calls) == [P.to_hex(P.STOP_FRAME), P.to_hex(P.gradient_frame(warm))]


async def test_slow_rotate_first_step(hass: HomeAssistant, light, zha_calls) -> None:
    entry = await setup_garland(hass, light)
    zha_calls.clear()
    await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": LIGHT, "effect": "slow_rotate", "speed": 100}, blocking=True)
    await settle(hass)
    frames = sent(zha_calls)
    assert frames[0] == P.to_hex(P.STOP_FRAME)
    decoded = bytes.fromhex(frames[1].replace(" ", ""))
    assert decoded[3] | decoded[4] << 8 == 120  # fade = 12 s step, in 100 ms units
    assert entry.runtime_data._rotate_task is not None
    # slowest drift: a step every 5 minutes, but the fade itself stays within 25.6 s
    zha_calls.clear()
    await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": LIGHT, "effect": "slow_rotate", "speed": 0}, blocking=True)
    await settle(hass)
    decoded = bytes.fromhex(sent(zha_calls)[1].replace(" ", ""))
    assert decoded[3] | decoded[4] << 8 == 256
    hass.states.async_set(LIGHT, "off")
    await settle(hass)
    assert entry.runtime_data._rotate_task is None


async def test_palettes(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    await hass.services.async_call(DOMAIN, "set_colors", {"entity_id": LIGHT, "colors": ["#ff0000"] * 5}, blocking=True)
    await hass.services.async_call(DOMAIN, "save_palette", {"entity_id": LIGHT, "name": " All  red ", "icon": "mdi:fire"}, blocking=True)
    await settle(hass)
    pal = hass.states.get(f"select.{PREFIX}_palette")
    assert pal.state == "All red" and "All red" in pal.attributes["options"]
    await hass.services.async_call(DOMAIN, "rename_palette", {"palette": "All red", "new_name": "Scarlet"}, blocking=True)
    await settle(hass)
    assert hass.states.get(f"select.{PREFIX}_palette").state == "Scarlet"
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "rename_palette", {"palette": "Scarlet", "new_name": "Ice"}, blocking=True)
    await hass.services.async_call(DOMAIN, "delete_palette", {"palette": "Scarlet"}, blocking=True)
    await settle(hass)
    pal = hass.states.get(f"select.{PREFIX}_palette")
    assert pal.state == "unknown" and "Scarlet" not in pal.attributes["options"]
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "apply_palette", {"entity_id": LIGHT, "palette": "Nope"}, blocking=True)


async def test_surprise(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    resp = await hass.services.async_call(DOMAIN, "surprise", {"entity_id": LIGHT}, blocking=True, return_response=True)
    show = resp[LIGHT]
    assert show["effect"] in ["candle", "opal", "glisten", "underwater", "cosmos", "sparkle"]
    assert 0 <= show["speed"] <= 15 and show["palette"] != "Rainbow"
    await settle(hass)
    assert hass.states.get(f"select.{PREFIX}_effect").state == show["effect"]


async def test_state_survives_restart_and_light_rename(hass: HomeAssistant, light, zha_calls) -> None:
    entry = await setup_garland(hass, light)
    await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": LIGHT, "effect": "cosmos", "speed": 33}, blocking=True)
    await settle(hass)
    # the light gets a new entity ID (e.g. by a rename script): Garland follows it
    er.async_get(hass).async_update_entity(LIGHT, new_entity_id="light.boom")
    hass.states.async_set("light.boom", "on")
    await settle(hass)
    await hass.async_block_till_done()
    assert entry.runtime_data.light_id == "light.boom"
    assert hass.states.get(f"select.{PREFIX}_effect").state == "cosmos"
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await settle(hass)
    assert hass.states.get(f"number.{PREFIX}_effect_speed").state == "33.0"


async def test_unknown_target(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "set_effect", {"entity_id": "light.nope", "effect": "candle"}, blocking=True)


async def test_card_is_served(hass: HomeAssistant, hass_client) -> None:
    """The card and its pictures are served under /garland, and added to the dashboard resources once."""
    from homeassistant.components.lovelace.const import LOVELACE_DATA
    from homeassistant.setup import async_setup_component

    from custom_components.garland import _register_card, async_remove_entry

    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, "lovelace", {})
    resources = hass.data[LOVELACE_DATA].resources
    await resources.async_load()
    resources.loaded = True
    # someone already added it by hand, without a version
    await resources.async_create_item({"res_type": "module", "url": "/garland/garland-card.js"})
    await resources.async_create_item({"res_type": "module", "url": "/local/other-card.js"})

    await _register_card(hass)
    await _register_card(hass)  # a second start doesn't add another one
    ours = [i for i in resources.async_items() if i["url"].startswith("/garland/")]
    assert len(ours) == 1 and ours[0]["url"].startswith("/garland/garland-card.js?v=") and ours[0]["type"] == "module"
    assert any(i["url"] == "/local/other-card.js" for i in resources.async_items())

    client = await hass_client()
    resp = await client.get("/garland/garland-card.js")
    assert resp.status == 200 and "customElements.define(\"garland-card\"" in await resp.text()
    for key in ["slow_rotate", "candle", "fireplace", "sparkle", "glisten", "opal", "prism", "underwater", "cosmos", "sunbeam", "enchant"]:
        assert (await client.get(f"/garland/images/{key}.jpg")).status == 200

    # removing the last Garland takes the resource away again, and leaves the others alone
    entry = MockConfigEntry(domain=DOMAIN, unique_id="x", data={"light": "x"})
    entry.add_to_hass(hass)
    await async_remove_entry(hass, entry)
    assert [i["url"] for i in resources.async_items()] == ["/local/other-card.js"]


async def test_new_presets_join_old_stores_once(hass: HomeAssistant, hass_storage, light, zha_calls) -> None:
    """A store from 0.1.x gets the new presets; ones you deleted or renamed stay gone."""
    hass_storage[f"{DOMAIN}.palettes"] = {
        "version": 1, "minor_version": 1, "key": f"{DOMAIN}.palettes",
        "data": {"palettes": [
            {"name": "Regenboog", "icon": "mdi:palette", "colors": [[0, 100], [120, 100]]},  # renamed Rainbow
            {"name": "Warm", "icon": "", "colors": [[20, 90]]},
            {"name": "Red", "icon": "", "colors": [[5, 50]]},  # own palette that happens to share a new name
        ]},
    }
    await setup_garland(hass, light)
    names = hass.states.get(f"select.{PREFIX}_palette").attributes["options"]
    assert names[:3] == ["Regenboog", "Warm", "Red"]
    assert "Rainbow" not in names and "Christmas" not in names  # not brought back
    for new in ("Orange", "Yellow", "Green", "Blue", "Purple", "Ocean", "Forest", "Aurora", "Halloween"):
        assert new in names
    assert names.count("Red") == 1
    saved = hass_storage[f"{DOMAIN}.palettes"]["data"]
    assert len(saved["seeded"]) == 16 and "Rainbow" in saved["seeded"]
    # deleting a new one keeps it deleted after a reload
    await hass.services.async_call(DOMAIN, "delete_palette", {"palette": "Ocean"}, blocking=True)
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    await hass.config_entries.async_reload(entry.entry_id)
    await settle(hass)
    assert "Ocean" not in hass.states.get(f"select.{PREFIX}_palette").attributes["options"]


GLIGHT = f"light.{PREFIX}_garland"


async def test_garland_light_is_the_whole_look(hass: HomeAssistant, light, zha_calls) -> None:
    """One light: on/off and brightness of the string, the look as its effect (all a scene needs)."""
    from unittest.mock import patch
    await setup_garland(hass, light)
    hass.states.async_set(LIGHT, "on", {"brightness": 128})
    await settle(hass)
    st = hass.states.get(GLIGHT)
    assert st.state == "on" and st.attributes["brightness"] == 128 and st.attributes["effect"] == "Rainbow"
    looks = st.attributes["effect_list"]
    assert looks[:4] == ["own", "own_drift", "Rainbow", "Rainbow · drift"] and looks[-1] == "enchant" and "candle" in looks

    lamp = []

    async def fake_lamp(self, service, **data):
        lamp.append((service, data))
    with patch("custom_components.garland.controller.GarlandController.async_lamp", fake_lamp), \
         patch("custom_components.garland.light.REASSERT_AFTER", 0):
        # a palette, drifting
        await hass.services.async_call("light", "turn_on", {"entity_id": GLIGHT, "effect": "Christmas · drift"}, blocking=True)
        await settle(hass)
        st = hass.states.get(GLIGHT)
        assert st.attributes["effect"] == "Christmas · drift"
        assert hass.states.get(f"select.{PREFIX}_effect").state == "slow_rotate"
        assert hass.states.get(f"select.{PREFIX}_palette").state == "Christmas"
        assert lamp == [("turn_on", {})]
        # a lamp effect with a brightness: the brightness goes in the frame and is set again afterwards
        lamp.clear(); zha_calls.clear()
        await hass.services.async_call("light", "turn_on", {"entity_id": GLIGHT, "effect": "candle", "brightness": 102}, blocking=True)
        await settle(hass)
        assert hass.states.get(GLIGHT).attributes["effect"] == "candle"
        assert sent(zha_calls)[-1] == P.to_hex(P.effect_frame("candle", 50, None, 40))
        assert lamp == [("turn_on", {"brightness": 102}), ("turn_on", {"brightness": 102})]
        # own colours, still: the effect stops, the colours stay
        await hass.services.async_call("light", "turn_on", {"entity_id": GLIGHT, "effect": "own"}, blocking=True)
        await settle(hass)
        assert hass.states.get(f"select.{PREFIX}_effect").state == "none"
        assert hass.states.get(GLIGHT).attributes["effect"] == "Christmas"   # still the Christmas colours
        # off goes to the string light
        lamp.clear()
        await hass.services.async_call("light", "turn_off", {"entity_id": GLIGHT, "transition": 2}, blocking=True)
        assert lamp == [("turn_off", {"transition": 2})]
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call("light", "turn_on", {"entity_id": GLIGHT, "effect": "Nope"}, blocking=True)
    hass.states.async_set(LIGHT, "unavailable")
    await settle(hass)
    assert hass.states.get(GLIGHT).state == "unavailable"


async def test_palettes_remember_their_style(hass: HomeAssistant, light, zha_calls) -> None:
    await setup_garland(hass, light)
    await hass.services.async_call("select", "select_option", {"entity_id": f"select.{PREFIX}_gradient_style", "option": "mirrored"}, blocking=True)
    await hass.services.async_call(DOMAIN, "save_palette", {"entity_id": LIGHT, "name": "Spiegel"}, blocking=True)
    await hass.services.async_call("select", "select_option", {"entity_id": f"select.{PREFIX}_gradient_style", "option": "linear"}, blocking=True)
    await hass.services.async_call(DOMAIN, "apply_palette", {"entity_id": LIGHT, "palette": "Spiegel"}, blocking=True)
    await settle(hass)
    assert hass.states.get(f"select.{PREFIX}_gradient_style").state == "mirrored"
    # presets have no style of their own: they keep the one you have
    await hass.services.async_call(DOMAIN, "apply_palette", {"entity_id": LIGHT, "palette": "Warm"}, blocking=True)
    await settle(hass)
    assert hass.states.get(f"select.{PREFIX}_gradient_style").state == "mirrored"
    # and the Garland light accepts the actions too
    await hass.services.async_call(DOMAIN, "apply_palette", {"entity_id": GLIGHT, "palette": "Ice"}, blocking=True)
    await settle(hass)
    assert hass.states.get(GLIGHT).attributes["effect"] == "Ice"
