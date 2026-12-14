"""The frames are byte-identical to the YAML engine Garland grew out of."""
import json
from pathlib import Path

from custom_components.garland import protocol as P


def test_frames_match_yaml_engine():
    cases = json.loads((Path(__file__).parent / "frames_from_yaml_engine.json").read_text())
    assert cases
    for case in cases:
        i = case["in"]
        got = [P.to_hex(f) for f in P.build_frames(
            i["colours"], i["style"], i["effect"], i["speed"], i["colour"],
            i["transition"], i["brightness"], i["offset"], i["stop"])]
        assert got == case["frames"], case


def test_known_frames():
    assert P.to_hex(P.STOP_FRAME) == "20 00 00"
    # candle at 50%: flags on+effect+speed, on, effect 1, speed 127 (50 * 2.55 rounds down in floats)
    assert P.to_hex(P.effect_frame("candle", 50)) == "a1 00 01 01 7f"
    frame = P.gradient_frame([[0, 100]] * 5)
    assert frame[:2] == bytes([0x51, 0x01]) and frame[-2:] == bytes([40, 0])


def test_slow_rotate_steps():
    assert P.slow_rotate_step(0) == 1800
    assert P.slow_rotate_step(100) == 12
    assert P.rotate([[1, 1], [2, 2], [3, 3]], 4) == [[2, 2], [3, 3], [1, 1]]
