"""Turning the colour formats people use into hue/saturation pairs."""
from __future__ import annotations

import colorsys
import re
from typing import Any

import voluptuous as vol

HEX = re.compile(r"^#?([0-9a-fA-F]{6})$")


def to_hs(value: Any) -> list[float]:
    """'#ff8800', 'ff8800', 'h,s', [h, s] or [r, g, b] -> [hue 0-360, saturation 0-100]."""
    if isinstance(value, str):
        text = value.strip()
        if m := HEX.match(text):
            rgb = [int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4)]
            return _rgb_to_hs(rgb)
        parts = [p for p in re.split(r"[,\s]+", text) if p]
        value = parts
    if isinstance(value, dict):
        if "h" in value and "s" in value:
            value = [value["h"], value["s"]]
        elif {"r", "g", "b"} <= set(value):
            value = [value["r"], value["g"], value["b"]]
    try:
        nums = [float(v) for v in value]
    except (TypeError, ValueError) as err:
        raise vol.Invalid(f"not a colour: {value!r}") from err
    if len(nums) == 2:
        return [round(nums[0] % 360, 1), round(min(max(nums[1], 0), 100), 1)]
    if len(nums) == 3:
        return _rgb_to_hs(nums)
    raise vol.Invalid(f"not a colour: {value!r}")


def _rgb_to_hs(rgb: list[float]) -> list[float]:
    r, g, b = (min(max(c, 0), 255) / 255 for c in rgb)
    h, s, _v = colorsys.rgb_to_hsv(r, g, b)
    return [round(h * 360 % 360, 1), round(s * 100, 1)]


def hs_to_hex(hs: list[float]) -> str:
    r, g, b = colorsys.hsv_to_rgb((hs[0] % 360) / 360, min(max(hs[1], 0), 100) / 100, 1)
    return "#{:02x}{:02x}{:02x}".format(*(round(c * 255) for c in (r, g, b)))


def colour_list(value: Any) -> list[list[float]]:
    """A list of colours (or one 'h,s;h,s' string) -> list of [h, s]; 1 to 9 colours."""
    if isinstance(value, str):
        value = [v for v in re.split(r"[;|]", value) if v.strip()]
    if not isinstance(value, (list, tuple)) or not value:
        raise vol.Invalid("give one to nine colours")
    out = [to_hs(v) for v in value]
    if len(out) > 9:
        raise vol.Invalid("at most nine colours")
    return out


def optional_colour(value: Any) -> list[float] | None:
    """One colour, or none/'default' for the effect's own colours."""
    if value is None or (isinstance(value, str) and value.strip().lower() in ("", "none", "default")):
        return None
    return to_hs(value)
