"""Paints one picture per effect for the Garland card (procedural, made for this project).
Output: custom_components/garland/frontend/images/<effect>.jpg, 400x400."""
import os
import cv2
import numpy as np

N = 400
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'custom_components', 'garland', 'frontend', 'images')
os.makedirs(OUT, exist_ok=True)
y, x = np.mgrid[0:N, 0:N].astype(np.float32)
X = (x / (N - 1)) * 2 - 1          # -1..1, left to right
Y = (y / (N - 1)) * 2 - 1          # -1..1, top to bottom


def noise(seed, cells, octaves=4, persistence=0.5):
    """Smooth fractal noise 0..1 from upscaled random grids."""
    rng = np.random.default_rng(seed)
    out = np.zeros((N, N), np.float32)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        c = cells * 2 ** o
        g = rng.random((c + 3, c + 3)).astype(np.float32)
        up = cv2.resize(g, (N + N // c * 3, N + N // c * 3), interpolation=cv2.INTER_CUBIC)[:N, :N]
        out += up * amp
        total += amp
        amp *= persistence
    out /= total
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


def glow(cx, cy, r, colour, strength=1.0):
    d2 = (X - cx) ** 2 + (Y - cy) ** 2
    return np.exp(-d2 / (2 * r * r))[..., None] * np.array(colour, np.float32) * strength


def ramp(t, stops):
    """Map 0..1 to colours via (pos, (r,g,b)) stops."""
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (3,), np.float32)
    for (p0, c0), (p1, c1) in zip(stops[:-1], stops[1:]):
        m = (t >= p0) & (t <= p1)
        f = ((t - p0) / (p1 - p0 + 1e-6))[..., None]
        out[m] = (np.array(c0, np.float32) * (1 - f) + np.array(c1, np.float32) * f)[m]
    return out


def points(seed, count, size_range, colour, blur, layer=None):
    rng = np.random.default_rng(seed)
    img = np.zeros((N, N, 3), np.float32) if layer is None else layer
    for _ in range(count):
        px, py = rng.integers(0, N, 2)
        r = rng.uniform(*size_range)
        b = rng.uniform(0.4, 1.0)
        cv2.circle(img, (int(px), int(py)), max(1, int(r)), [c * b for c in colour], -1, cv2.LINE_AA)
    return cv2.GaussianBlur(img, (0, 0), blur) if blur else img


def sparkle(img, cx, cy, size, colour, intensity=1.0):
    """Four-pointed star: two thin glowing streaks plus a core."""
    d = np.abs(X - cx), np.abs(Y - cy)
    streak = np.exp(-d[1] / (size * 0.04)) * np.exp(-d[0] / size) + np.exp(-d[0] / (size * 0.04)) * np.exp(-d[1] / size)
    core = np.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / (2 * (size * 0.12) ** 2))
    img += (streak * 0.9 + core * 1.4)[..., None] * np.array(colour, np.float32) * intensity


def save(name, img):
    img = np.clip(img, 0, 1)
    bgr = (img[..., ::-1] * 255).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, f'{name}.jpg'), bgr, [cv2.IMWRITE_JPEG_QUALITY, 84])


# ---------------------------------------------------------------- Kaars
img = ramp((Y + 1) / 2, [(0, (0.10, 0.05, 0.03)), (1, (0.02, 0.01, 0.01))])
img += glow(0, -0.15, 0.55, (1.0, 0.45, 0.10), 0.55)
img += glow(0, -0.2, 0.22, (1.0, 0.65, 0.25), 0.6)
yy = (Y + 0.20) / 0.36                                   # flame: teardrop pointing up
half_w = 0.16 * np.sqrt(np.clip(1 - yy, 0, 2) / 2) * np.clip(1 + yy, 0, 1) ** 0.45
core = np.clip(1 - np.abs(X + 0.01 * np.sin(yy * 3)) / (half_w + 1e-3), 0, 1) * (np.abs(yy) < 1)
flame = np.clip(core * 2.2, 0, 1)
flame = cv2.GaussianBlur(flame.astype(np.float32), (0, 0), 4) ** 0.8
core = cv2.GaussianBlur(core.astype(np.float32), (0, 0), 4)
img = img * (1 - flame[..., None] * 0.95) + ramp(core * 1.6 + yy.clip(-1, 1) * 0.15, [(0, (1.0, 0.40, 0.06)), (0.5, (1.0, 0.72, 0.28)), (1, (1.0, 0.97, 0.86))]) * flame[..., None]
body = ((np.abs(X) < 0.2) & (Y > 0.22)).astype(np.float32)
body = cv2.GaussianBlur(body, (0, 0), 2)
img = img * (1 - body[..., None]) + body[..., None] * (ramp(np.clip(1 - (Y - 0.2) * 0.9, 0, 1), [(0, (0.25, 0.18, 0.12)), (1, (0.95, 0.80, 0.62))]) * (0.75 + 0.25 * np.cos(X * 6))[..., None])
img += glow(0, 0.2, 0.05, (0.2, 0.1, 0.05), 1)            # wick shadow
img += points(3, 14, (4, 12), (1.0, 0.6, 0.25), 6) * 0.5
save('candle', img)

# ---------------------------------------------------------------- Haardvuur
def stretched(seed, cells, sx=1, sy=3):
    n = noise(seed, cells, 4)
    return cv2.resize(n[: N // sy, : N // sx], (N, N), interpolation=cv2.INTER_CUBIC)
t1, t2 = stretched(11, 6), stretched(12, 10)
base = np.clip((Y + 1) / 2, 0, 1)                              # 0 top .. 1 bottom
f = np.clip(base * 1.55 - 0.55 + (t1 - 0.5) * 0.9 + (t2 - 0.5) * 0.35, 0, 1)
f = np.clip(f * (1 - 0.35 * np.abs(X) ** 2), 0, 1)
img = ramp(f, [(0, (0.02, 0.0, 0.0)), (0.25, (0.35, 0.03, 0.01)), (0.5, (0.90, 0.28, 0.03)), (0.75, (1.0, 0.62, 0.15)), (1, (1.0, 0.93, 0.65))])
img += points(13, 45, (1, 2.5), (1.0, 0.55, 0.15), 1.0) * (1 - base[..., None]) * 1.2
img *= np.clip(1.15 - base * 0.25, 0, 1)[..., None]
save('fireplace', img)

# ---------------------------------------------------------------- Onderwater
img = ramp((Y + 1) / 2, [(0, (0.10, 0.55, 0.75)), (0.5, (0.03, 0.30, 0.55)), (1, (0.01, 0.08, 0.22))])
a, b = noise(21, 5, 3), noise(22, 5, 3)
caustic = np.clip(1 - np.abs(a - b) * 9, 0, 1) ** 3
img += caustic[..., None] * np.array([0.45, 0.85, 1.0], np.float32) * (0.9 - 0.4 * (Y + 1) / 2)[..., None]
ang = np.arctan2(Y + 1.6, X - 0.2)
rays = (0.5 + 0.5 * np.sin(ang * 38)) ** 6 * np.clip(1 - (Y + 1) / 1.6, 0, 1)
img += cv2.GaussianBlur(rays.astype(np.float32), (0, 0), 3)[..., None] * np.array([0.25, 0.45, 0.55], np.float32)
bub = np.zeros((N, N, 3), np.float32)
rng = np.random.default_rng(23)
for _ in range(10):
    cx, cy, r = int(rng.integers(40, 360)), int(rng.integers(60, 380)), int(rng.integers(4, 11))
    cv2.circle(bub, (cx, cy), r, (0.7, 0.9, 1.0), 1, cv2.LINE_AA)
img += cv2.GaussianBlur(bub, (0, 0), 0.6) * 0.8
save('underwater', img)

# ---------------------------------------------------------------- Kosmos
img = ramp((Y + 1) / 2, [(0, (0.04, 0.03, 0.12)), (1, (0.01, 0.01, 0.04))])
neb = noise(31, 3, 5) ** 2.2
neb2 = noise(32, 4, 5) ** 2.5
img += neb[..., None] * np.array([0.75, 0.18, 0.65], np.float32) * 0.9
img += neb2[..., None] * np.array([0.15, 0.35, 0.95], np.float32) * 0.8
img += points(33, 220, (0.5, 1.2), (1, 1, 1), 0.7) * 1.2
for cx, cy, s in [(-0.5, -0.4, 0.16), (0.45, 0.2, 0.12), (0.1, -0.7, 0.09)]:
    sparkle(img, cx, cy, s, (0.85, 0.9, 1.0), 0.8)
save('cosmos', img)

# ---------------------------------------------------------------- Sprankel
img = ramp((Y + 1) / 2, [(0, (0.03, 0.04, 0.10)), (1, (0.06, 0.04, 0.10))])
img += points(41, 18, (8, 22), (0.5, 0.4, 0.2), 10) * 0.35          # soft bokeh
rng = np.random.default_rng(42)
for _ in range(16):
    cx, cy = rng.uniform(-0.9, 0.9, 2)
    s = rng.uniform(0.05, 0.22)
    sparkle(img, cx, cy, s, (1.0, 0.88, 0.55), rng.uniform(0.5, 1.1))
save('sparkle', img)

# ---------------------------------------------------------------- Glinster
img = ramp((X + Y + 2) / 4, [(0, (0.20, 0.14, 0.06)), (1, (0.07, 0.05, 0.03))])
for seed, cnt, size, col, bl, k in [(51, 30, (14, 34), (1.0, 0.80, 0.45), 6, 0.35), (52, 50, (5, 12), (1.0, 0.92, 0.70), 2, 0.5), (53, 120, (1, 2.5), (1, 1, 0.9), 0.8, 1.0)]:
    img += points(seed, cnt, size, col, bl) * k
sheen = np.exp(-((X - Y * 0.6 + 0.1) ** 2) / 0.05)
img += sheen[..., None] * np.array([0.35, 0.28, 0.15], np.float32)
save('glisten', img)

# ---------------------------------------------------------------- Opaal
n1, n2, n3 = noise(61, 3, 4), noise(62, 5, 4), noise(63, 8, 3)
hue = (0.45 + n1 * 0.9) % 1.0                                   # mostly teal, blue, pink, gold
flash = np.clip((n2 - 0.45) * 3, 0, 1) ** 1.5
hsv = np.stack([hue * 179, (0.10 + 0.55 * flash) * 255, (0.80 + 0.20 * n3) * 255], -1).astype(np.uint8)
img = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB).astype(np.float32) / 255
img = img * 0.85 + np.array([0.12, 0.12, 0.14], np.float32)
save('opal', img)

# ---------------------------------------------------------------- Prisma
img = ramp((Y + 1) / 2, [(0, (0.04, 0.04, 0.07)), (1, (0.02, 0.02, 0.03))])
apex = np.array([-0.05, 0.05])
ang = np.arctan2(Y - apex[1], X - apex[0])
fan = (X > apex[0]) & (ang > -0.05) & (ang < 0.55)
hue = np.clip((ang + 0.05) / 0.6, 0, 1)
spec = cv2.cvtColor(np.stack([hue * 150, np.full_like(hue, 230), np.full_like(hue, 255)], -1).astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32) / 255
fade = np.clip(1 - (np.hypot(X - apex[0], Y - apex[1]) - 0.15) * 0.4, 0.3, 1)
img = np.where(fan[..., None], img * 0.2 + spec * fade[..., None] * 0.95, img)
beam = np.exp(-((Y - 0.05 - (X + 1) * 0.0 + 0.0) ** 2) / 0.0025) * (X < -0.05) * (X > -1.1)
img += cv2.GaussianBlur(beam.astype(np.float32), (0, 0), 2)[..., None] * 0.9
tri = np.array([[(-0.35 + 1) / 2 * N, (0.45 + 1) / 2 * N], [(0.25 + 1) / 2 * N, (0.45 + 1) / 2 * N], [(-0.05 + 1) / 2 * N, (-0.35 + 1) / 2 * N]], np.int32)
glass = np.zeros((N, N, 3), np.float32)
cv2.fillPoly(glass, [tri], (0.12, 0.14, 0.18), cv2.LINE_AA)
img = img * (1 - (glass.sum(-1, keepdims=True) > 0) * 0.5) + glass
edge = np.zeros((N, N, 3), np.float32)
cv2.polylines(edge, [tri], True, (0.85, 0.9, 1.0), 2, cv2.LINE_AA)
img += edge
img = cv2.GaussianBlur(img, (0, 0), 0.7)
save('prism', img)

# ---------------------------------------------------------------- Zonnestraal
img = ramp((Y + 1) / 2, [(0, (1.0, 0.80, 0.42)), (0.55, (0.95, 0.52, 0.18)), (1, (0.45, 0.18, 0.08))])
sx, sy = -0.45, -0.55
ang = np.arctan2(Y - sy, X - sx)
dist = np.hypot(X - sx, Y - sy)
rays = (0.5 + 0.5 * np.sin(ang * 22 + noise(71, 3, 2) * 3)) ** 3 * np.clip(1.4 - dist, 0, 1)
img += rays[..., None] * np.array([1.0, 0.85, 0.55], np.float32) * 0.35
img += glow(sx, sy, 0.18, (1.0, 0.98, 0.85), 1.2) + glow(sx, sy, 0.5, (1.0, 0.8, 0.4), 0.35)
save('sunbeam', img)

# ---------------------------------------------------------------- Betoverend
r = np.hypot(X, Y)
th = np.arctan2(Y, X)
swirl = 0.5 + 0.5 * np.sin(th * 3 + r * 9 + noise(81, 3, 3) * 4)
img = ramp(swirl * np.clip(1.2 - r * 0.6, 0, 1), [(0, (0.06, 0.02, 0.12)), (0.45, (0.40, 0.08, 0.50)), (0.8, (0.85, 0.35, 0.75)), (1, (1.0, 0.75, 0.95))])
img += glow(0, 0, 0.35, (0.55, 0.25, 0.75), 0.45)
img += points(82, 60, (1, 2.5), (1.0, 0.85, 1.0), 0.8) * 1.1
rng = np.random.default_rng(83)
for _ in range(6):
    cx, cy = rng.uniform(-0.8, 0.8, 2)
    sparkle(img, cx, cy, rng.uniform(0.05, 0.12), (1.0, 0.85, 1.0), 0.7)
save('enchant', img)

# ---------------------------------------------------------------- Langzaam draaien
w = noise(91, 2, 3)
t = ((X * 0.32 + Y * 0.22 + w * 0.25) + 0.5) % 1.0
hsv = np.stack([t * 179, np.full_like(t, 150), (0.85 + 0.15 * np.sin(t * 6.283 * 2)) * 255], -1).astype(np.uint8)
img = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB).astype(np.float32) / 255
silk = 0.5 + 0.5 * np.sin((X * 0.32 + Y * 0.22 + w * 0.25) * 30)
img = img * (0.82 + 0.18 * silk[..., None])
img = cv2.GaussianBlur(img, (0, 0), 2.0)
save('slow_rotate', img)

print('written to', OUT, sorted(os.listdir(OUT)))
