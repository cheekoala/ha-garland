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

# looks: what the tree shows, as the effect of Garland's light (one entity in a scene brings all of it back)
LOOK_OWN = "own"              # the colours as they are, standing still
LOOK_OWN_DRIFT = "own_drift"  # the colours as they are, slowly drifting
DRIFT_SUFFIX = " · drift"     # "Christmas · drift" = that palette, slowly drifting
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
    # base colours: one colour, with a little life in it
    {"name": "Red", "icon": "mdi:heart", "colors": [[0, 100], [356, 92], [0, 100], [4, 94], [0, 100]]},
    {"name": "Orange", "icon": "mdi:fire", "colors": [[24, 100], [20, 95], [24, 100], [28, 92], [24, 100]]},
    {"name": "Yellow", "icon": "mdi:star", "colors": [[48, 100], [44, 92], [48, 100], [52, 88], [48, 100]]},
    {"name": "Green", "icon": "mdi:leaf", "colors": [[120, 100], [115, 92], [120, 100], [126, 90], [120, 100]]},
    {"name": "Blue", "icon": "mdi:water", "colors": [[225, 100], [220, 92], [225, 100], [230, 94], [225, 100]]},
    {"name": "Purple", "icon": "mdi:flower", "colors": [[280, 100], [275, 90], [280, 100], [286, 92], [280, 100]]},
    # themes
    {"name": "Ocean", "icon": "mdi:waves", "colors": [[190, 100], [205, 90], [175, 70], [220, 100], [195, 55]]},
    {"name": "Forest", "icon": "mdi:pine-tree-variant", "colors": [[110, 90], [85, 80], [140, 100], [60, 70], [125, 60]]},
    {"name": "Aurora", "icon": "mdi:weather-night", "colors": [[150, 90], [170, 80], [280, 70], [130, 100], [300, 55]]},
    {"name": "Halloween", "icon": "mdi:halloween", "colors": [[25, 100], [275, 90], [30, 100], [110, 85], [270, 100]]},
]
# the first palettes Garland shipped with; stores from before "seeded" was kept had exactly these
FIRST_PRESETS = ["Rainbow", "Christmas", "Warm", "Sunset", "Ice", "Party"]

FRONTEND_URL = "/garland"
CARD_FILE = "garland-card.js"

SIGNAL_UPDATE = "garland_update_{}"
