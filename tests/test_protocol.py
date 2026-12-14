"""The frames are byte-identical to the YAML engine Garland grew out of."""
import json
from pathlib import Path

from custom_components.garland import protocol as P


def test_frames_match_yaml_engine():
    """The building blocks are byte-identical to the original YAML engine (which used speed = pct * 2.55
    and unlimited fades); Garland itself maps speed to a safe range and caps fades, tested below."""
    cases = json.loads((Path(__file__).parent / "frames_from_yaml_engine.json").read_text())
    assert cases
    for case in cases:
        i = case["in"]
        if i["effect"] in P.EFFECT_CODES:
            raw = max(0, min(255, int(round(i["speed"] * 2.55))))
            got = [P.effect_frame_raw(i["effect"], raw, i["colour"], i["brightness"])]
        else:
            got = ([P.STOP_FRAME] if i["stop"] else []) + [
                P.gradient_frame(i["colours"], i["style"], i["transition"], i["brightness"], i["offset"])]
        assert [P.to_hex(f) for f in got] == case["frames"], case


def test_known_frames():
    assert P.to_hex(P.STOP_FRAME) == "20 00 00"
    # candle at 50%: flags on+effect+speed, on, effect 1, speed 128 (the middle of the safe range)
    assert P.to_hex(P.effect_frame("candle", 50)) == "a1 00 01 01 80"
    frame = P.gradient_frame([[0, 100]] * 5)
    assert frame[:2] == bytes([0x51, 0x01]) and frame[-2:] == bytes([40, 0])


def test_speed_stays_in_the_safe_range():
    assert P.speed_byte(0) == 26 and P.speed_byte(100) == 230 and P.speed_byte(50) == 128
    assert P.speed_byte(-5) == 26 and P.speed_byte(250) == 230
    assert all(26 <= P.speed_byte(p) <= 230 for p in range(101))


def test_fades_are_capped():
    frames = P.build_frames([[0, 100]] * 5, transition=1800)
    fade = frames[-1][3] | frames[-1][4] << 8
    assert fade == 256  # 25.6 s


def test_slow_rotate_steps():
    assert P.slow_rotate_step(0) == 300
    assert P.slow_rotate_step(100) == 12
    assert P.slow_rotate_step(30) == 114
    assert P.rotate([[1, 1], [2, 2], [3, 3]], 4) == [[2, 2], [3, 3], [1, 1]]
