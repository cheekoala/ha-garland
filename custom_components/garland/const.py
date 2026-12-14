"""Constants for Garland."""
from __future__ import annotations

DOMAIN = "garland"
CONF_LIGHT = "light"

# effects as the user sees them: "none", our own "slow_rotate", then the lamp's built-in ones
EFFECT_NONE = "none"
EFFECT_SLOW_ROTATE = "slow_rotate"
LAMP_EFFECTS = [
    "candle",
    "fireplace",
    "sparkle",
    "glisten",
    "opal",
    "prism",
    "underwater",
    "cosmos",
    "sunbeam",
    "enchant",
]
EFFECTS = [EFFECT_NONE, EFFECT_SLOW_ROTATE, *LAMP_EFFECTS]
# effects without a colour of their own (the lamp ignores one)
EFFECTS_WITHOUT_COLOUR = {"candle", "fireplace", "prism", EFFECT_SLOW_ROTATE}
# calm effects for "surprise" (no slow rotate: that's a daytime thing)
CALM_EFFECTS = ["candle", "opal", "glisten", "underwater", "cosmos", "sparkle"]

STYLES = ["linear", "scattered", "mirrored"]
DEFAULT_SPEED = 50
DEFAULT_ROTATE_SPEED = 30
COLOUR_COUNT = 5

ZHA_ENDPOINT = 11
ZHA_CLUSTER = 0xFC03
ZHA_MANUFACTURER = 4107  # Signify
FRAME_GAP = 0.15  # seconds between frames
DEBOUNCE = 0.25  # seconds; quick changes (dragging on the wheel) become one message

PRESET_PALETTES = [
    {"name": "Rainbow", "icon": "mdi:palette", "colors": [[0, 100], [40, 100], [120, 100], [220, 100], [280, 100]]},
    {"name": "Christmas", "icon": "mdi:pine-tree", "colors": [[0, 100], [120, 100], [40, 80], [120, 100], [0, 100]]},
    {"name": "Warm", "icon": "mdi:white-balance-incandescent", "colors": [[20, 90], [32, 75], [12, 95], [38, 55], [26, 85]]},
    {"name": "Sunset", "icon": "mdi:weather-sunset", "colors": [[345, 90], [5, 95], [22, 100], [38, 90], [275, 65]]},
    {"name": "Ice", "icon": "mdi:snowflake", "colors": [[195, 55], [210, 80], [180, 30], [225, 65], [200, 15]]},
    {"name": "Party", "icon": "mdi:party-popper", "colors": [[300, 100], [50, 100], [180, 100], [0, 100], [260, 100]]},
]

FRONTEND_URL = "/garland"
CARD_FILE = "garland-card.js"

SIGNAL_UPDATE = "garland_update_{}"
