"""Frames for the Hue multicolour cluster (0xFC03, command 0).

Pure functions, no Home Assistant imports, so they can be tested on their own.

Frame layout (little endian), as Zigbee2MQTT sends it to real Hue lights:

    flags (2 bytes): 1 on, 2 brightness, 8 xy, 16 fade, 32 effect, 64 gradient params,
                     128 effect speed, 256 gradient colours
    then, in this order: on, brightness, xy, fade (units of 100 ms), effect type,
    gradient block (size, count << 4, style, 2 reserved, 3 bytes per colour), effect speed,
    gradient params (scale = count * 8, offset 0)

An effect is sent as on + effect (+ xy colour) + speed. Stopping an effect is the frame
20 00 00. A palette is on + fade + gradient colours + gradient params.
"""
from __future__ import annotations

from collections.abc import Sequence

EFFECT_CODES: dict[str, int] = {
    "candle": 1,
    "fireplace": 2,
    "prism": 3,
    "sparkle": 10,
    "opal": 11,
    "glisten": 12,
    "underwater": 14,
    "cosmos": 15,
    "sunbeam": 16,
    "enchant": 17,
}
STYLE_CODES: dict[str, int] = {"linear": 0, "scattered": 2, "mirrored": 4}
STOP_FRAME = bytes([0x20, 0x00, 0x00])
MAX_COLOURS = 9
DEFAULT_COLOURS: list[list[float]] = [[0, 100], [40, 100], [120, 100], [220, 100], [280, 100]]

FLAG_ON, FLAG_BRI, FLAG_XY, FLAG_FADE = 1, 2, 8, 16
FLAG_EFFECT, FLAG_PARAMS, FLAG_SPEED, FLAG_GRADIENT = 32, 64, 128, 256


def hs_to_xy(hue: float, sat: float) -> tuple[float, float]:
    """Hue (0-360) and saturation (0-100) at full value to CIE xy (Hue's wide gamut matrix)."""
    h = (hue % 360) / 60
    s = min(max(sat, 0), 100) / 100
    i = int(h)
    f = h - i
    p, q, t = 1 - s, 1 - s * f, 1 - s * (1 - f)
    rgb = [[1, t, p], [q, 1, p], [p, 1, t], [p, q, 1], [t, p, 1], [1, p, q]][i % 6]
    r, g, b = (((u + 0.055) / 1.055) ** 2.4 if u > 0.04045 else u / 12.92 for u in rgb)
    x = r * 0.664511 + g * 0.154324 + b * 0.162028
    y = r * 0.283881 + g * 0.668433 + b * 0.047685
    z = r * 0.000088 + g * 0.072310 + b * 0.986039
    total = x + y + z
    if total <= 0:
        return 0.3127, 0.3290
    return x / total, y / total


def _u16(value: int) -> list[int]:
    return [value % 256, value // 256]


def _clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


def _brightness(pct: float) -> int:
    return _clamp(int(round(pct * 254 / 100)), 1, 254)


def rotate(colours: Sequence[Sequence[float]], offset: int) -> list[list[float]]:
    """The palette moved `offset` places along the string (used by slow rotate)."""
    cols = [list(c) for c in colours][:MAX_COLOURS] or [list(c) for c in DEFAULT_COLOURS]
    v = int(offset) % len(cols)
    return cols[v:] + cols[:v]


def gradient_frame(
    colours: Sequence[Sequence[float]],
    style: str = "linear",
    transition: float = 0.4,
    brightness_pct: float = 0,
    offset: int = 0,
) -> bytes:
    """Colours along the string (hue/sat pairs), faded in over `transition` seconds."""
    cols = rotate(colours, offset)
    n = len(cols)
    block = [4 + 3 * n, n * 16, STYLE_CODES.get(style, 0), 0, 0]
    for hue, sat in cols:
        x, y = hs_to_xy(hue, sat)
        xi = _clamp(int(round(x / 0.7347 * 4095)), 0, 4095)
        yi = _clamp(int(round(y / 0.8264 * 4095)), 0, 4095)
        block += [xi % 256, (xi // 256) % 16 + (yi % 16) * 16, (yi // 16) % 256]
    flags = FLAG_ON | FLAG_FADE | FLAG_PARAMS | FLAG_GRADIENT
    body = [1]
    if brightness_pct > 0:
        flags |= FLAG_BRI
        body.append(_brightness(brightness_pct))
    fade = _clamp(int(round(transition * 10)), 0, 65535)
    body += _u16(fade) + block + [n * 8, 0]
    return bytes(_u16(flags) + body)


def effect_frame(
    effect: str,
    speed_pct: float = 50,
    colour: Sequence[float] | None = None,
    brightness_pct: float = 0,
) -> bytes:
    """A built-in lamp effect, optionally in one colour of your own."""
    code = EFFECT_CODES[effect]
    flags = FLAG_ON | FLAG_EFFECT | FLAG_SPEED
    body = [1]
    if brightness_pct > 0:
        flags |= FLAG_BRI
        body.append(_brightness(brightness_pct))
    if colour is not None:
        x, y = hs_to_xy(colour[0], colour[1])
        xw = min(int(round(x * 65535)), 65535)
        yw = min(int(round(y * 65535)), 65535)
        flags |= FLAG_XY
        body += _u16(xw) + _u16(yw)
    speed = _clamp(int(round(speed_pct * 2.55)), 0, 255)
    body += [code, speed]
    return bytes(_u16(flags) + body)


def build_frames(
    colours: Sequence[Sequence[float]],
    style: str = "linear",
    effect: str = "none",
    speed_pct: float = 50,
    effect_colour: Sequence[float] | None = None,
    transition: float = 0.4,
    brightness_pct: float = 0,
    offset: int = 0,
    stop_effect: bool = False,
) -> list[bytes]:
    """Everything to send for one change, in order."""
    if effect in EFFECT_CODES:
        return [effect_frame(effect, speed_pct, effect_colour, brightness_pct)]
    frames = [STOP_FRAME] if stop_effect else []
    frames.append(gradient_frame(colours, style, transition, brightness_pct, offset))
    return frames


def to_hex(frame: bytes) -> str:
    """The form ZHA's issue_zigbee_cluster_command expects for a bytes parameter."""
    return " ".join(f"{b:02x}" for b in frame)


def slow_rotate_step(speed_pct: float) -> int:
    """Seconds per step of slow rotate: 0% = 30 minutes, 100% = 12 seconds, never under 5."""
    return max(int(round(1800 * (12 / 1800) ** (speed_pct / 100))), 5)
