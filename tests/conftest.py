"""Fixtures: a fake ZHA string light, and the ZHA command captured instead of sent."""
from __future__ import annotations

from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

IEEE = "00:17:88:01:0b:aa:bb:cc"
LIGHT = "light.kerstboom"


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    yield


@pytest.fixture(autouse=True)
def fast():
    """No real waiting between changes and frames."""
    with patch("custom_components.garland.controller.DEBOUNCE", 0.01), \
         patch("custom_components.garland.controller.FRAME_GAP", 0):
        yield


@pytest.fixture
def zha_calls(hass: HomeAssistant):
    return async_mock_service(hass, "zha", "issue_zigbee_cluster_command")


@pytest.fixture
def light(hass: HomeAssistant):
    zha_entry = MockConfigEntry(domain="zha", title="ZHA")
    zha_entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=zha_entry.entry_id, identifiers={("zha", IEEE)},
        manufacturer="Signify Netherlands B.V.", model="LCX012", name="Kerstboom",
    )
    entity = er.async_get(hass).async_get_or_create(
        "light", "zha", f"{IEEE}-11", suggested_object_id="kerstboom", device_id=device.id,
        config_entry=zha_entry,
    )
    assert entity.entity_id == LIGHT
    hass.states.async_set(LIGHT, "on", {"supported_color_modes": ["xy"]})
    return entity
