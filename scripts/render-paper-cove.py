"""Rebake Paper Cove's water layers with NumPy and Pillow, keeping the animated SVG intact."""

import re
from base64 import b64encode
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 2048, 1280
x = np.arange(W, dtype="f")[None, :] / W
y = np.arange(H, dtype="f")[:, None] / H


def noise(rng, w, h):
    seeds = rng.normal(size=(h, w)).astype("f")
    return np.asarray(Image.fromarray(seeds).resize((W, H), Image.Resampling.BICUBIC))


def glow(u, v, a, b):
    return np.exp(-(((x - u) / a) ** 2 + ((y - v) / b) ** 2))


def caustics(rng):
    # Refract parallel rays through the slope of a smooth wave field. Sum the
    # rays reaching each patch of sand, then soften the finest details.
    u = np.fft.rfftfreq(W)[None, :] * 100
    v = np.fft.fftfreq(H)[:, None] * 65
    k2 = u * u + v * v
    waves = np.fft.rfft2(rng.standard_normal((H, W), dtype="f"))
    waves *= np.exp(-3 * k2) + 0.08 * np.exp(-0.85 * k2)
    rays = np.zeros((H, W), dtype="f")
    shifts = []
    for k, coord, scale in ((u, x, W), (v, y, H)):
        slope = np.fft.irfft2(1j * k * waves)
        shifts.append((coord * scale + 0.5 + slope * (24 / slope.std()) * (scale / W)).astype("f"))
    for j in range(3):
        for i in range(3):
            offsets = []
            for field in shifts:
                row = field * (1 - j / 3) + np.roll(field, -1, axis=0) * (j / 3)
                offsets.append((row * (1 - i / 3) + np.roll(row, -1, axis=1) * (i / 3)).astype("i"))
            index = (offsets[1] % H) * W + (offsets[0] % W)
            rays += np.bincount(index.ravel(), minlength=H * W).reshape(H, W)
    energy = Image.fromarray(np.clip(rays * 3, 0, 255).astype("uint8"))

    def blur(r):
        return np.asarray(energy.filter(ImageFilter.GaussianBlur(r)), dtype="f") / 27

    return 0.55 * blur(1.3) + 0.25 * blur(3.4) + 0.20 * blur(11)


def willow(seed, blur, origin, scale):
    # Project a spray of willow leaves onto the water, with a soft penumbra.
    rnd = np.random.default_rng(seed)
    img = Image.new("L", (W, H))
    draw = ImageDraw.Draw(img)
    for start, reach, drop in (
        (0, 725, 150),
        (50, 530, 320),
        (210, 405, 110),
        (330, 136, 190),
        (70, 285, 540),
        (-80, 190, 720),
    ):
        alpha = int(rnd.uniform(145, 232))

        def branch(t, start=start, reach=reach, drop=drop):
            return (
                np.array(origin)
                + np.array([start + reach * (1 - (1 - t) ** 1.45), drop * (0.4 * t + 0.6 * t * t)])
                * scale
            )

        draw.line([tuple(branch(t)) for t in np.linspace(0, 1, 32)], fill=alpha, width=4)
        for i, t in enumerate(np.arange(0.12, 1, 46 / np.hypot(reach, drop))):
            length = rnd.uniform(96, 205) * scale
            p = branch(t)
            angle = 0.25 + i % 2 * 1.14 + 0.45 * t + rnd.uniform(-0.3, 0.3)
            axis = length * np.array([np.cos(angle), np.sin(angle)])
            normal = np.array([-axis[1], axis[0]])
            curve = rnd.uniform(-0.32, 0.1)
            points = []
            for side in [1, -1]:
                for r in np.linspace(0, 1, 22)[::side]:
                    points.append(
                        tuple(
                            p
                            + r * axis
                            + (curve * r * (1 - r) * 3 + side * 0.09 * np.sin(np.pi * r) ** 1.4)
                            * normal
                        )
                    )
            draw.polygon(points, fill=alpha)
    return np.asarray(img.filter(ImageFilter.GaussianBlur(blur)), dtype="f") / 255


def water_layers():
    rng = np.random.default_rng(487)
    light = caustics(rng)
    tides = noise(rng, 7, 9) * 0.62 + noise(rng, 19, 25) * 0.24 + noise(rng, 46, 54) * 0.11
    foam = noise(rng, 17, 24)
    clear = glow(0.53, 0.44, 0.34, 0.43)
    rim = np.clip(1.45 - 1.76 * clear, 0.09, 1)
    sun = glow(0.34, 0.04, 0.34, 0.32) + glow(0.6, 0.98, 0.28, 0.32) * 0.6

    shade = (
        0.37 * willow(18, 22, (65, -80), 1.16)
        + 0.44 * willow(105, 7, (-35, -45), 1.09)
        + 0.32 * willow(52, 12, (-44, -25), 0.86)[::-1, ::-1]
    )
    shade *= 0.66 + noise(rng, 21, 19) * 0.11

    def render(night):
        def color(day, dusk):
            return np.array(list(bytes.fromhex(dusk if night else day)), dtype="f")

        def mix(base, tint, weight):
            return base + (tint - base) * np.clip(weight, 0, 1)[..., None]

        water = mix(
            color("e3e7ed", "272e3b"), color("d7dee7", "1c202a"), 0.22 + 0.44 * y + 0.20 * tides
        )
        water = mix(water, color("e5e7ed", "252b36"), 0.63 * glow(0.07, 0.65, 0.5, 0.49))
        water = mix(water, color("faf9f8", "232933"), 0.42 + 0.13 * tides - 0.28 * y)
        water = mix(water, color("fffbf4", "343442"), sun + 0.05 * tides)
        water = mix(water, color("ffffff", "14161e"), clear * 1.2)
        water = mix(water, color("fafbfc", "1c202e"), glow(0.75, 0.16, 0.42, 0.35) * 0.58)
        sheen = np.maximum(0, light - 0.55) * (0.27 + 0.11 * foam) * rim
        water = mix(water, color("ffffff", "9ba8bd"), sheen * (0.11 if night else 0.69))
        water = mix(water, color("a2a7b3", "10111a"), shade)
        water += ((light - 1) * 1.8 * rim + 1.35 * rng.standard_normal((H, W), dtype="f"))[..., None]
        return Image.fromarray(np.clip(water, 0, 255).astype("uint8"))

    for name in ("day", "night"):
        yield name, render(name == "night")


def update_water():
    svg = Path(__file__).resolve().parents[1] / "themes/paper-cove/illustrations/paper-cove.svg"
    content = svg.read_text(encoding="utf-8")
    for name, image in water_layers():
        data = BytesIO()
        image.save(data, format="WEBP", quality=88, method=6)
        frame = b64encode(data.getvalue()).decode("ascii")
        pattern = rf'(<image class="water {name}"[^>]*href="data:image/webp;base64,)[^"]+'
        content, count = re.subn(pattern, r"\g<1>" + frame, content)
        if count != 1:
            raise ValueError(f"Expected one {name} water layer, found {count}")
    svg.write_text(content, encoding="utf-8")


if __name__ == "__main__":
    update_water()
