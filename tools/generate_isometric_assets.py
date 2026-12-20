#!/usr/bin/env python3
"""Create deterministic, hand-authored oblique pixel-art sheets using stdlib."""
import json
import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets"

PALETTES = {
    "grass": ("#263d3c", "#45644a", "#638553", "#8ba460", "#c5bd78"),
    "dirt": ("#493a36", "#745247", "#a57655", "#c59568", "#e0bc83"),
    "stone": ("#333a45", "#525c65", "#77817c", "#a4a493", "#d0c8a9"),
    "water": ("#1e3e54", "#2b6372", "#38858a", "#5ba29a", "#94c39d"),
    "wood": ("#3c2c32", "#654249", "#95614f", "#c0875c", "#e0bd79"),
    "cave": ("#282c3a", "#3b4050", "#55596a", "#777786", "#a6a397"),
}
INK = "#26313a"


def rgb(value, alpha=255):
    value = value.lstrip("#")
    return tuple(bytes.fromhex(value)) + (alpha,)


class Canvas:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.data = bytearray(width * height * 4)

    def pixel(self, x, y, color):
        x, y = int(x), int(y)
        if 0 <= x < self.width and 0 <= y < self.height:
            i = (y * self.width + x) * 4
            self.data[i:i + 4] = bytes(color)

    def rect(self, x, y, width, height, color):
        color = bytes(color)
        left, top = max(0, int(x)), max(0, int(y))
        right = min(self.width, int(x + width))
        bottom = min(self.height, int(y + height))
        for row in range(top, bottom):
            start = (row * self.width + left) * 4
            self.data[start:start + (right - left) * 4] = color * (right - left)

    def polygon(self, points, color):
        color = bytes(color)
        min_y = max(0, min(p[1] for p in points))
        max_y = min(self.height - 1, max(p[1] for p in points))
        for y in range(min_y, max_y + 1):
            scan_y = y + 0.5
            intersections = []
            for i, (x1, y1) in enumerate(points):
                x2, y2 = points[(i + 1) % len(points)]
                if (y1 <= scan_y < y2) or (y2 <= scan_y < y1):
                    intersections.append(x1 + (scan_y - y1) * (x2 - x1) / (y2 - y1))
            intersections.sort()
            for i in range(0, len(intersections) - 1, 2):
                start = max(0, math.ceil(intersections[i] - 0.5))
                end = min(self.width - 1, math.floor(intersections[i + 1] - 0.5))
                self.rect(start, y, end - start + 1, 1, color)

    def line(self, x0, y0, x1, y1, color):
        x0, y0, x1, y1 = map(int, (x0, y0, x1, y1))
        dx, dy = abs(x1 - x0), abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        error = dx - dy
        while True:
            self.pixel(x0, y0, color)
            if x0 == x1 and y0 == y1:
                break
            twice = error * 2
            if twice > -dy:
                error -= dy
                x0 += sx
            if twice < dx:
                error += dx
                y0 += sy

    def ellipse(self, cx, cy, rx, ry, color):
        for y in range(max(0, int(cy - ry)), min(self.height, int(cy + ry + 1))):
            dy = (y + 0.5 - cy) / max(ry, 1)
            extent = rx * math.sqrt(max(0, 1 - dy * dy))
            self.rect(math.ceil(cx - extent), y, math.floor(cx + extent) - math.ceil(cx - extent) + 1, 1, color)

    def stamp(self, x, y, rows, palette):
        for dy, row in enumerate(rows):
            for dx, symbol in enumerate(row):
                if symbol != ".":
                    self.pixel(x + dx, y + dy, rgb(palette[symbol]))

    def save(self, path):
        raw = bytearray()
        stride = self.width * 4
        for y in range(self.height):
            raw.append(0)
            raw.extend(self.data[y * stride:(y + 1) * stride])

        def chunk(name, body):
            payload = name + body
            return struct.pack(">I", len(body)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)

        png = b"\x89PNG\r\n\x1a\n"
        png += chunk(b"IHDR", struct.pack(">2I5B", self.width, self.height, 8, 6, 0, 0, 0))
        png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        png += chunk(b"IEND", b"")
        path.write_bytes(png)


def diamond(canvas, x, y, colors, surface, seed):
    c0, c1, c2, c3, c4 = [rgb(c) for c in colors]
    points = [(x + 24, y), (x + 47, y + 12), (x + 24, y + 24), (x, y + 12)]
    canvas.polygon(points, c2)
    canvas.line(x + 24, y, x, y + 12, c3)
    canvas.line(x + 47, y + 12, x + 24, y + 24, c1)
    if surface in ("grass", "grass_dark", "forest"):
        for i in range(7):
            px = x + 5 + ((seed * 7 + i * 13) % 38)
            py = y + 4 + ((seed * 11 + i * 7) % 15)
            if (px - x - 24) ** 2 / 560 + (py - y - 12) ** 2 / 60 < 0.86:
                canvas.pixel(px, py, (c3, c4, c2)[i % 3])
    elif surface in ("dirt", "path", "farm", "farm_soil", "crop_rows", "village_road"):
        for i in range(8):
            px = x + 5 + ((seed * 5 + i * 11) % 38)
            py = y + 4 + ((seed * 3 + i * 5) % 15)
            if (px - x - 24) ** 2 / 560 + (py - y - 12) ** 2 / 60 < 0.86:
                canvas.rect(px, py, 2 if i % 4 == 0 else 1, 1, (c0, c3, c4)[i % 3])
    elif surface in ("water", "deep_water", "shore"):
        for i in range(4):
            px = x + 9 + ((seed + i * 9) % 27)
            py = y + 6 + ((seed * 3 + i * 4) % 12)
            canvas.line(px, py, px + 3 + i % 3, py, (c3, c4, c2)[i % 3])
    elif surface in ("stone", "cave"):
        for i in range(8):
            px = x + 7 + ((seed + i * 9) % 34)
            py = y + 4 + ((seed * 3 + i * 5) % 15)
            canvas.pixel(px, py, (c0, c3, c4)[i % 3])


TILES = [
    ("grass", "grass"), ("grass_light", "grass"), ("grass_forest", "grass"),
    ("dirt", "dirt"), ("village_road", "dirt"), ("stone", "stone"),
    ("sand", "dirt"), ("water", "water"), ("deep_water", "water"),
    ("shore", "dirt"), ("bridge", "wood"), ("farm_soil", "dirt"),
    ("crop_rows", "grass"), ("cave_floor", "cave"), ("ramp_grass", "grass"),
    ("cliff_grass", "grass"), ("cliff_rock", "stone"), ("flowers", "grass"),
]


def draw_tile(canvas, x, y, name, seed):
    palette = PALETTES["water" if "water" in name else "wood" if name == "bridge"
                       else "stone" if name in ("stone", "cliff_rock", "cave_floor")
                       else "dirt" if name in ("dirt", "village_road", "sand", "shore", "farm_soil", "crop_rows")
                       else "grass"]
    surface = "water" if name == "water" else "deep_water" if name == "deep_water" else name
    diamond(canvas, x, y, palette, surface, seed)
    c = [rgb(v) for v in palette]
    if name == "shore":
        canvas.polygon([(x + 24, y + 2), (x + 44, y + 12), (x + 24, y + 15), (x + 5, y + 12)], c[3])
        canvas.line(x + 8, y + 13, x + 22, y + 20, c[4])
    elif name == "bridge":
        canvas.polygon([(x + 5, y + 12), (x + 24, y + 2), (x + 43, y + 12), (x + 24, y + 22)], c[2])
        for offset in range(0, 34, 6):
            canvas.line(x + 7 + offset, y + 11 - offset // 4, x + 9 + offset, y + 13 - offset // 4, c[4])
        canvas.line(x + 8, y + 11, x + 24, y + 20, c[0])
        canvas.line(x + 24, y + 20, x + 40, y + 11, c[0])
    elif name == "farm_soil":
        for offset in (-5, 0, 5):
            canvas.line(x + 14 + offset, y + 7, x + 24 + offset, y + 12, c[0])
            canvas.line(x + 24 + offset, y + 12, x + 34 + offset, y + 7, c[0])
    elif name == "crop_rows":
        plant, leaf = rgb(PALETTES["grass"][2]), rgb(PALETTES["grass"][4])
        for px, py in ((16, 11), (24, 15), (32, 11), (21, 8), (29, 18)):
            canvas.line(x + px, y + py + 4, x + px, y + py, plant)
            canvas.pixel(x + px - 1, y + py + 1, leaf)
            canvas.pixel(x + px + 1, y + py + 2, leaf)
    elif name == "ramp_grass":
        canvas.line(x + 7, y + 14, x + 21, y + 5, c[0])
        canvas.line(x + 21, y + 5, x + 40, y + 14, c[3])
    elif name == "flowers":
        for px, py in ((14, 11), (27, 8), (34, 15), (21, 17)):
            canvas.line(x + px, y + py + 3, x + px, y + py + 6, c[1])
            canvas.pixel(x + px, y + py, rgb("#f3d37e"))


def make_terrain():
    fw, fh, cols = 48, 40, 6
    canvas = Canvas(fw * cols, fh * ((len(TILES) + cols - 1) // cols))
    for i, (name, _) in enumerate(TILES):
        x, y = (i % cols) * fw, (i // cols) * fh
        draw_tile(canvas, x, y, name, i * 41 + 17)
        if name.startswith("cliff"):
            p = PALETTES["grass" if name == "cliff_grass" else "stone"]
            top = rgb(p[2])
            side = rgb(p[0])
            light = rgb(p[1])
            canvas.polygon([(x + 24, y + 24), (x + 47, y + 12), (x + 47, y + 25), (x + 24, y + 38)], side)
            canvas.polygon([(x, y + 12), (x + 24, y + 24), (x + 24, y + 38), (x, y + 26)], light)
            canvas.line(x + 24, y + 24, x + 47, y + 12, top)
            canvas.line(x, y + 12, x + 24, y + 24, top)
            canvas.line(x + 24, y + 38, x + 47, y + 25, rgb(p[0]))
    path = OUT / "terrain/isometric_terrain.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(path)
    metadata = {
        "name": "Oblique ground and elevation tiles",
        "frameWidth": fw, "frameHeight": fh, "columns": cols,
        "rows": (len(TILES) + cols - 1) // cols,
        "animations": {name: {"frames": [i], "fps": 1} for i, (name, _) in enumerate(TILES)}
    }
    (path.with_suffix(".json")).write_text(json.dumps(metadata, indent=2) + "\n")


PROPS = ["oak", "pine", "young_tree", "berry_bush", "ore_rock", "crystal_ore",
         "flower_clump", "fence_east", "fence_south", "campfire", "well",
         "vegetable_crate", "signpost", "reed_clump", "mine_entrance", "stump"]


def tree(canvas, x, y, variant=0):
    p = PALETTES["grass"]
    wood = PALETTES["wood"]
    canvas.ellipse(x + 32, y + 70, 20, 7, rgb("#26333b"))
    canvas.polygon([(x + 27, y + 70), (x + 38, y + 70), (x + 37, y + 48), (x + 28, y + 48)], rgb(wood[1]))
    for dx, dy, rx, ry, color in [
        (32, 35, 25, 30, p[1]), (22, 23, 18, 19, p[2]), (42, 23, 17, 18, p[0]),
        (31, 12, 14, 15, p[3])
    ]:
        canvas.ellipse(x + dx, y + dy, rx, ry, rgb(color))
    canvas.ellipse(x + 22, y + 22, 8, 13, rgb(p[4]))
    canvas.ellipse(x + 43, y + 35, 7, 11, rgb(p[0]))
    if variant == 1:
        canvas.polygon([(x + 32, y + 2), (x + 54, y + 44), (x + 10, y + 44)], rgb(p[2]))
        canvas.polygon([(x + 32, y + 2), (x + 54, y + 44), (x + 32, y + 38)], rgb(p[0]))
        canvas.polygon([(x + 32, y + 13), (x + 51, y + 58), (x + 13, y + 58)], rgb(p[1]))
        canvas.polygon([(x + 32, y + 13), (x + 51, y + 58), (x + 32, y + 52)], rgb(p[0]))


def draw_prop(canvas, x, y, name, index):
    if name in ("oak", "young_tree", "pine"):
        if name == "pine":
            tree(canvas, x, y, 1)
        else:
            tree(canvas, x, y, 0)
            if name == "young_tree":
                canvas.rect(x + 19, y + 50, 26, 19, rgb(PALETTES["grass"][1]))
    elif name == "berry_bush":
        p = PALETTES["grass"]
        canvas.ellipse(x + 32, y + 68, 23, 8, rgb("#26333b"))
        for cx, cy, rx, ry, color in [(20, 51, 15, 13, p[1]), (35, 44, 18, 16, p[2]), (46, 53, 14, 12, p[0])]:
            canvas.ellipse(x + cx, y + cy, rx, ry, rgb(color))
        for px, py in ((20, 48), (34, 38), (45, 50), (31, 57)):
            canvas.pixel(x + px, y + py, rgb("#e65d64"))
    elif name in ("ore_rock", "crystal_ore"):
        p = PALETTES["stone"]
        canvas.ellipse(x + 32, y + 69, 21, 7, rgb("#26333b"))
        canvas.polygon([(x + 11, y + 64), (x + 15, y + 48), (x + 27, y + 38), (x + 43, y + 43),
                        (x + 53, y + 57), (x + 48, y + 68), (x + 19, y + 70)], rgb(p[1]))
        canvas.polygon([(x + 15, y + 48), (x + 27, y + 38), (x + 34, y + 52), (x + 27, y + 63)], rgb(p[3]))
        canvas.polygon([(x + 34, y + 52), (x + 43, y + 43), (x + 53, y + 57), (x + 48, y + 68)], rgb(p[0]))
        if name == "crystal_ore":
            for px, py in ((24, 49), (37, 57), (43, 48)):
                canvas.polygon([(x + px, y + py + 7), (x + px + 3, y + py), (x + px + 6, y + py + 7)], rgb("#8de2d1"))
                canvas.pixel(x + px + 3, y + py + 2, rgb("#d5fff1"))
    elif name == "flower_clump":
        p = PALETTES["grass"]
        canvas.ellipse(x + 32, y + 71, 20, 6, rgb("#26333b"))
        for px, py, petal in ((19, 57, "#f1d778"), (31, 46, "#e78978"), (43, 56, "#b8a7df"), (34, 65, "#f3e7ae")):
            canvas.line(x + px, y + py + 4, x + px, y + py + 11, rgb(p[1]))
            canvas.pixel(x + px, y + py, rgb(petal))
            canvas.pixel(x + px - 1, y + py + 1, rgb("#fff0b0"))
            canvas.pixel(x + px + 1, y + py + 1, rgb("#fff0b0"))
    elif name.startswith("fence"):
        canvas.ellipse(x + 32, y + 73, 24, 5, rgb("#26333b"))
        wood = PALETTES["wood"]
        if name == "fence_east":
            for dx in (16, 43):
                canvas.polygon([(x + dx, y + 34), (x + dx + 6, y + 31), (x + dx + 6, y + 71), (x + dx, y + 74)], rgb(wood[1]))
            canvas.polygon([(x + 16, y + 43), (x + 48, y + 27), (x + 48, y + 36), (x + 16, y + 51)], rgb(wood[3]))
            canvas.polygon([(x + 16, y + 57), (x + 48, y + 41), (x + 48, y + 49), (x + 16, y + 65)], rgb(wood[2]))
        else:
            for dx in (16, 43):
                canvas.polygon([(x + dx, y + 32), (x + dx + 6, y + 35), (x + dx + 6, y + 72), (x + dx, y + 69)], rgb(wood[1]))
            canvas.polygon([(x + 14, y + 39), (x + 47, y + 55), (x + 47, y + 64), (x + 14, y + 48)], rgb(wood[3]))
            canvas.polygon([(x + 14, y + 54), (x + 47, y + 69), (x + 47, y + 77), (x + 14, y + 62)], rgb(wood[2]))
    elif name == "campfire":
        canvas.ellipse(x + 32, y + 73, 22, 7, rgb("#26333b"))
        canvas.line(x + 17, y + 67, x + 46, y + 58, rgb("#70463c"))
        canvas.line(x + 19, y + 59, x + 46, y + 69, rgb("#a9784b"))
        canvas.polygon([(x + 32, y + 58), (x + 25, y + 43), (x + 33, y + 24), (x + 40, y + 45)], rgb("#ed794a"))
        canvas.polygon([(x + 32, y + 54), (x + 29, y + 42), (x + 34, y + 33), (x + 37, y + 45)], rgb("#ffd076"))
    elif name == "well":
        canvas.ellipse(x + 32, y + 72, 22, 7, rgb("#26333b"))
        canvas.polygon([(x + 11, y + 53), (x + 32, y + 42), (x + 53, y + 53), (x + 32, y + 65)], rgb("#7a8580"))
        canvas.polygon([(x + 11, y + 53), (x + 32, y + 65), (x + 32, y + 77), (x + 11, y + 65)], rgb("#49535a"))
        canvas.polygon([(x + 32, y + 65), (x + 53, y + 53), (x + 53, y + 65), (x + 32, y + 77)], rgb("#353f49"))
        canvas.polygon([(x + 14, y + 53), (x + 32, y + 44), (x + 49, y + 53), (x + 32, y + 62)], rgb("#243e52"))
    elif name in ("vegetable_crate", "signpost", "stump", "reed_clump", "mine_entrance"):
        canvas.ellipse(x + 32, y + 73, 21, 6, rgb("#26333b"))
        if name == "vegetable_crate":
            canvas.polygon([(x + 13, y + 51), (x + 32, y + 42), (x + 52, y + 51), (x + 32, y + 61)], rgb("#c08a59"))
            canvas.polygon([(x + 13, y + 51), (x + 32, y + 61), (x + 32, y + 74), (x + 13, y + 64)], rgb("#805448"))
            canvas.polygon([(x + 32, y + 61), (x + 52, y + 51), (x + 52, y + 64), (x + 32, y + 74)], rgb("#61464a"))
            for px in (23, 31, 39):
                canvas.pixel(x + px, y + 46, rgb("#84ad64"))
        elif name == "signpost":
            canvas.rect(x + 29, y + 35, 5, 38, rgb("#795044"))
            canvas.polygon([(x + 9, y + 37), (x + 33, y + 30), (x + 55, y + 39), (x + 31, y + 48)], rgb("#d4ad6d"))
            canvas.line(x + 13, y + 38, x + 32, y + 44, rgb("#805247"))
        elif name == "stump":
            canvas.polygon([(x + 17, y + 68), (x + 20, y + 49), (x + 44, y + 49), (x + 47, y + 68)], rgb("#795044"))
            canvas.ellipse(x + 32, y + 50, 14, 5, rgb("#c0875c"))
            canvas.ellipse(x + 32, y + 50, 7, 2, rgb("#946447"))
        elif name == "reed_clump":
            for px, h in ((18, 29), (27, 44), (36, 36), (44, 25)):
                canvas.line(x + px, y + 73, x + px - 3, y + 73 - h, rgb("#7b9b61"))
                canvas.line(x + px + 1, y + 73, x + px + 4, y + 73 - h + 8, rgb("#b0b96e"))
        else:
            canvas.polygon([(x + 10, y + 71), (x + 11, y + 55), (x + 20, y + 40), (x + 31, y + 34),
                            (x + 43, y + 40), (x + 54, y + 57), (x + 54, y + 72)], rgb("#313744"))
            canvas.polygon([(x + 18, y + 70), (x + 21, y + 56), (x + 31, y + 49), (x + 43, y + 56),
                            (x + 48, y + 71)], rgb("#141d2a"))


def make_props():
    fw, fh, cols = 64, 80, 4
    canvas = Canvas(fw * cols, fh * ((len(PROPS) + cols - 1) // cols))
    animations = {}
    for i, name in enumerate(PROPS):
        x, y = (i % cols) * fw, (i // cols) * fh
        draw_prop(canvas, x, y, name, i)
        animations[name] = {"frames": [i], "fps": 1, "pivot": [0.5, 1]}
    path = OUT / "environment/isometric_props.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(path)
    path.with_suffix(".json").write_text(json.dumps({
        "name": "Oblique environment props", "frameWidth": fw, "frameHeight": fh,
        "columns": cols, "rows": (len(PROPS) + cols - 1) // cols,
        "animations": animations
    }, indent=2) + "\n")


def make_building(canvas, x, y, kind):
    wood = PALETTES["wood"]
    stone = PALETTES["stone"]
    canvas.ellipse(x + 48, y + 105, 39, 9, rgb("#26333b"))
    wall = {"cottage": "#d2ae78", "smithy": "#777b76", "inn": "#d5c596"}[kind]
    roof = {"cottage": "#a94e4a", "smithy": "#53606b", "inn": "#4c6b63"}[kind]
    canvas.polygon([(x + 13, y + 46), (x + 48, y + 28), (x + 84, y + 47), (x + 48, y + 68)], rgb(wood[1]))
    canvas.polygon([(x + 13, y + 46), (x + 48, y + 68), (x + 48, y + 97), (x + 13, y + 76)], rgb(wall))
    canvas.polygon([(x + 48, y + 68), (x + 84, y + 47), (x + 84, y + 78), (x + 48, y + 97)], rgb("#987451"))
    roof_color = rgb(roof)
    canvas.polygon([(x + 5, y + 46), (x + 47, y + 5), (x + 91, y + 46), (x + 48, y + 68)], roof_color)
    canvas.polygon([(x + 5, y + 46), (x + 47, y + 5), (x + 48, y + 18), (x + 18, y + 49)], rgb("#d18a61"))
    canvas.polygon([(x + 48, y + 18), (x + 91, y + 46), (x + 48, y + 68)], rgb("#613c4b"))
    canvas.line(x + 47, y + 5, x + 91, y + 46, rgb(wood[0]))
    canvas.line(x + 5, y + 46, x + 48, y + 68, rgb(wood[0]))
    canvas.polygon([(x + 35, y + 78), (x + 48, y + 71), (x + 60, y + 78), (x + 48, y + 86)], rgb("#392f39"))
    canvas.polygon([(x + 35, y + 78), (x + 48, y + 86), (x + 48, y + 97), (x + 35, y + 90)], rgb("#69453f"))
    canvas.polygon([(x + 48, y + 86), (x + 60, y + 78), (x + 60, y + 89), (x + 48, y + 97)], rgb("#463740"))
    for px, py in ((23, 61), (65, 66)):
        canvas.polygon([(x + px, y + py), (x + px + 9, y + py - 5), (x + px + 18, y + py),
                        (x + px + 9, y + py + 5)], rgb("#314b5d"))
        canvas.line(x + px + 9, y + py - 4, x + px + 9, y + py + 4, rgb("#d4c17e"))
    if kind == "smithy":
        canvas.rect(x + 66, y + 16, 8, 24, rgb(stone[1]))
        canvas.rect(x + 68, y + 11, 12, 6, rgb(stone[3]))
        canvas.pixel(x + 71, y + 29, rgb("#f2a45e"))
    elif kind == "inn":
        canvas.line(x + 11, y + 49, x + 86, y + 49, rgb("#ecd38b"))
        canvas.rect(x + 43, y + 41, 12, 5, rgb("#f5e8bd"))


def make_buildings():
    kinds = ["cottage", "smithy_workshop", "shrine_inn"]
    canvas = Canvas(96 * len(kinds), 112)
    for i, kind in enumerate(kinds):
        make_building(canvas, i * 96, 0, {"smithy_workshop": "smithy", "shrine_inn": "inn"}.get(kind, kind))
    path = OUT / "buildings/isometric_village_buildings.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(path)
    path.with_suffix(".json").write_text(json.dumps({
        "name": "Hearthvale isometric buildings", "frameWidth": 96, "frameHeight": 112,
        "columns": 3, "rows": 1,
        "animations": {kind: {"frames": [i], "fps": 1, "pivot": [0.5, 1]} for i, kind in enumerate(kinds)}
    }, indent=2) + "\n")


def make_char_sheet(path, metadata_path, name, colors, frames=3, width=32, height=40):
    directions = ["down", "left", "right", "up"]
    canvas = Canvas(width * frames, height * len(directions))
    hair, coat, trim = [rgb(c) for c in colors]
    for row, direction in enumerate(directions):
        for frame in range(frames):
            x, y = frame * width, row * height
            stride = (-2, 0, 2)[frame] if frames == 3 else 0
            canvas.ellipse(x + 16, y + 37, 8, 2, rgb("#29313b"))
            canvas.rect(x + 10 + stride, y + 31, 5, 6, rgb("#765348"))
            canvas.rect(x + 18 - stride, y + 31, 5, 6, rgb("#59434a"))
            canvas.polygon([(x + 8, y + 22), (x + 24, y + 22), (x + 25, y + 32),
                            (x + 7, y + 32)], coat)
            canvas.line(x + 9, y + 24, x + 22, y + 24, trim)
            canvas.ellipse(x + 16, y + 12, 9, 10, rgb("#e5b580"))
            canvas.polygon([(x + 7, y + 12), (x + 9, y + 5), (x + 15, y + 2),
                            (x + 23, y + 5), (x + 25, y + 13), (x + 22, y + 16),
                            (x + 20, y + 9), (x + 10, y + 9)], hair)
            if direction == "down":
                canvas.pixel(x + 13, y + 13, rgb("#483940"))
                canvas.pixel(x + 19, y + 13, rgb("#483940"))
            elif direction == "left":
                canvas.pixel(x + 10, y + 13, rgb("#483940"))
                canvas.rect(x + 5, y + 20, 4, 8, trim)
            elif direction == "right":
                canvas.pixel(x + 21, y + 13, rgb("#483940"))
                canvas.rect(x + 23, y + 20, 4, 8, trim)
            else:
                canvas.polygon([(x + 8, y + 13), (x + 10, y + 5), (x + 16, y + 2),
                                (x + 22, y + 5), (x + 24, y + 13), (x + 21, y + 18),
                                (x + 11, y + 18)], hair)
            if frame == 1:
                canvas.rect(x + 12 + stride, y + 33, 5, 3, rgb("#c18c63"))
            elif frame == 2:
                canvas.rect(x + 17 - stride, y + 33, 5, 3, rgb("#c18c63"))
    animations = {}
    for row, direction in enumerate(directions):
        base = row * frames
        animations[f"idle_{direction}"] = {"frames": [base + frames // 2], "fps": 1}
        animations[f"walk_{direction}"] = {
            "frames": [base, base + frames - 1] if frames > 1 else [base], "fps": 8
        }
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(path)
    metadata_path.write_text(json.dumps({
        "name": name, "frameWidth": width, "frameHeight": height,
        "columns": frames, "rows": len(directions), "animations": animations
    }, indent=2) + "\n")


def make_animal_sheet():
    directions = ["down", "left", "right", "up"]
    species = ["hare", "deer"]
    fw, fh, frames = 32, 32, 2
    canvas = Canvas(fw * frames, fh * len(directions) * len(species))
    animations = {}
    for species_index, kind in enumerate(species):
        for direction_index, direction in enumerate(directions):
            row = species_index * len(directions) + direction_index
            for frame in range(frames):
                x, y = frame * fw, row * fh
                fur = "#bb8b62" if kind == "hare" else "#a36948"
                dark = "#694a43" if kind == "hare" else "#704b3e"
                canvas.ellipse(x + 16, y + 29, 10, 2, rgb("#29313b"))
                if direction == "down":
                    canvas.ellipse(x + 16, y + 19, 9, 7, rgb(fur))
                    canvas.ellipse(x + 16, y + 11, 6, 6, rgb(fur))
                    canvas.pixel(x + 14, y + 11, rgb("#49363b"))
                    canvas.pixel(x + 18, y + 11, rgb("#49363b"))
                    if kind == "hare":
                        canvas.polygon([(x + 12, y + 10), (x + 11, y + 1), (x + 15, y + 8)], rgb(dark))
                        canvas.polygon([(x + 18, y + 8), (x + 21, y + 1), (x + 20, y + 10)], rgb(fur))
                    else:
                        canvas.line(x + 13, y + 7, x + 10, y + 3, rgb("#d6c08b"))
                        canvas.line(x + 19, y + 7, x + 22, y + 3, rgb("#d6c08b"))
                elif direction == "up":
                    canvas.ellipse(x + 16, y + 19, 9, 7, rgb(fur))
                    canvas.ellipse(x + 16, y + 10, 6, 6, rgb(dark))
                    if kind == "hare":
                        canvas.line(x + 13, y + 9, x + 11, y + 1, rgb(dark))
                        canvas.line(x + 19, y + 9, x + 21, y + 1, rgb(fur))
                    else:
                        canvas.line(x + 12, y + 8, x + 8, y + 2, rgb("#d6c08b"))
                        canvas.line(x + 20, y + 8, x + 24, y + 2, rgb("#d6c08b"))
                else:
                    side = 1 if direction == "right" else -1
                    canvas.ellipse(x + 16, y + 20, 10, 6, rgb(fur))
                    canvas.ellipse(x + 17 + side * 4, y + 13, 6, 6, rgb(dark))
                    canvas.pixel(x + 22 if side > 0 else x + 11, y + 13, rgb("#f2d78e"))
                    if kind == "hare":
                        canvas.line(x + 15 + side * 4, y + 10, x + 13 + side * 5, y + 2, rgb(fur))
                    else:
                        canvas.line(x + 16 + side * 3, y + 9, x + 13 + side * 4, y + 2, rgb("#d6c08b"))
                        canvas.line(x + 17 + side * 4, y + 9, x + 21 + side * 5, y + 3, rgb("#d6c08b"))
                leg_x = (10, 21) if frame == 0 else (12, 19)
                for px in leg_x:
                    canvas.line(x + px, y + 23, x + px - 1 + frame, y + 28, rgb(dark))
            base = row * frames
            for animation, indexes, fps in (
                ("idle", [base], 1), ("walk", [base, base + 1], 6)
            ):
                animations[f"{animation}_{kind}_{direction}"] = {"frames": indexes, "fps": fps}
    path = OUT / "animals/wildlife_oblique.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(path)
    path.with_suffix(".json").write_text(json.dumps({
        "name": "Oblique woodland wildlife", "frameWidth": fw, "frameHeight": fh,
        "columns": frames, "rows": len(directions) * len(species), "animations": animations
    }, indent=2) + "\n")


def main():
    make_terrain()
    make_props()
    make_buildings()
    make_char_sheet(OUT / "characters/wayfarer_oblique.png",
                    OUT / "characters/wayfarer_oblique.json",
                    "Oblique wayfarer, four walking directions",
                    ("#633c47", "#397c83", "#edc66f"))
    make_animal_sheet()
    villagers = [
        ("npc_elder_sol", ("#e0c58f", "#6a7683", "#d9b66f")),
        ("npc_smith_vulcan", ("#9a6547", "#814950", "#c89c63")),
        ("npc_fisher_kai", ("#392f43", "#487d89", "#8fc2b0")),
    ]
    for name, colors in villagers:
        make_char_sheet(OUT / f"npcs/{name}_oblique.png",
                        OUT / f"npcs/{name}_oblique.json",
                        f"Oblique villager: {name}", colors, frames=1)
    print("Generated isometric terrain, props, buildings, wayfarer, and wildlife sheets.")


if __name__ == "__main__":
    main()
