#!/usr/bin/env python3
"""Generate three original top-down village buildings with the Python standard library."""
import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PNG = ROOT / "assets/buildings/topdown_village_buildings.png"
OUT_JSON = ROOT / "assets/buildings/topdown_village_buildings.json"
FRAME = 64
FRAME_COUNT = 3
WIDTH, HEIGHT = FRAME * FRAME_COUNT, FRAME

PALETTE = [
    "#111827", "#263445", "#3e5962", "#63827a",
    "#a9b58a", "#e5d7a8", "#f4f0d8", "#552e3a",
    "#a94c4c", "#ed8750", "#f6c45b", "#327da0",
    "#58bdba", "#7182b7", "#ad8fd1", "#eff7f0",
]
COLORS = {name: tuple(bytes.fromhex(value[1:])) + (255,)
          for name, value in zip("KstglcfRhoYbapvq", PALETTE)}
COLORS["T"] = COLORS["t"]


class Canvas:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.pixels = bytearray(width * height * 4)

    def pixel(self, x, y, color):
        if 0 <= x < self.width and 0 <= y < self.height:
            offset = (y * self.width + x) * 4
            self.pixels[offset:offset + 4] = bytes(color)

    def rect(self, x, y, width, height, color):
        for py in range(y, y + height):
            for px in range(x, x + width):
                self.pixel(px, py, COLORS[color])

    def line(self, x0, y0, x1, y1, color):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        error = dx + dy
        while True:
            self.pixel(x0, y0, COLORS[color])
            if x0 == x1 and y0 == y1:
                break
            twice = 2 * error
            if twice >= dy:
                error += dy
                x0 += sx
            if twice <= dx:
                error += dx
                y0 += sy

    def polygon(self, points, color):
        min_y = max(0, min(y for _, y in points))
        max_y = min(self.height - 1, max(y for _, y in points))
        for y in range(min_y, max_y + 1):
            intersections = []
            for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
                if y1 == y2 or not (min(y1, y2) <= y < max(y1, y2)):
                    continue
                intersections.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
            intersections.sort()
            for left, right in zip(intersections[::2], intersections[1::2]):
                for x in range(int(left), int(right) + 1):
                    self.pixel(x, y, COLORS[color])

    def stamp(self, x, y, rows):
        for dy, row in enumerate(rows):
            for dx, symbol in enumerate(row):
                if symbol != ".":
                    self.pixel(x + dx, y + dy, COLORS[symbol])


def draw_shadow(canvas, silhouette):
    canvas.polygon(silhouette, "s")
    canvas.line(12, 57, 50, 57, "K")
    canvas.line(15, 58, 48, 58, "s")


def draw_cottage(canvas):
    draw_shadow(canvas, [(11, 51), (16, 48), (47, 48), (54, 53), (50, 57), (14, 57), (9, 54)])
    canvas.polygon([(10, 25), (30, 8), (53, 25), (53, 49), (49, 54),
                    (14, 54), (10, 49)], "K")
    canvas.polygon([(13, 27), (30, 11), (50, 27), (50, 45), (46, 50),
                    (17, 50), (13, 45)], "c")

    # Uneven courses, timber braces and chips make the plaster walls read as pixels.
    canvas.rect(15, 39, 33, 2, "l")
    canvas.line(15, 43, 24, 43, "g")
    canvas.line(40, 43, 48, 43, "g")
    canvas.line(15, 48, 23, 48, "l")
    canvas.line(41, 48, 48, 48, "l")
    canvas.rect(14, 50, 37, 2, "K")
    canvas.rect(26, 39, 12, 14, "R")
    canvas.rect(28, 40, 8, 12, "h")
    canvas.rect(29, 42, 6, 10, "R")
    canvas.rect(33, 46, 1, 1, "Y")
    canvas.line(25, 53, 39, 53, "K")
    canvas.line(23, 55, 41, 55, "c")

    # The roof has a peaked silhouette, a ridge, and irregular shingle clusters.
    canvas.polygon([(8, 27), (30, 7), (56, 27), (51, 40), (13, 40)], "K")
    canvas.polygon([(11, 26), (30, 10), (53, 26), (49, 37), (15, 37)], "R")
    canvas.polygon([(12, 25), (30, 11), (30, 37), (15, 37)], "h")
    canvas.polygon([(30, 11), (52, 26), (49, 37), (30, 37)], "R")
    canvas.line(30, 11, 30, 37, "K")
    for x, y, color in [
        (17, 23, "o"), (22, 19, "h"), (25, 27, "R"), (17, 30, "R"),
        (23, 34, "o"), (37, 20, "h"), (41, 27, "o"), (36, 33, "h"),
        (46, 31, "R"), (28, 16, "o"), (32, 23, "h"),
    ]:
        canvas.stamp(x, y, ["." + color, color + color])
    canvas.line(12, 27, 16, 35, "o")
    canvas.line(49, 28, 47, 36, "h")
    canvas.line(15, 38, 49, 38, "K")

    # Recessed windows with pale crossbars and chunky sills.
    for x in (15, 42):
        canvas.rect(x, 42, 7, 7, "K")
        canvas.rect(x + 1, 43, 5, 5, "b")
        canvas.rect(x + 2, 43, 1, 4, "f")
        canvas.rect(x + 1, 45, 5, 1, "c")
        canvas.rect(x - 1, 49, 9, 2, "R")
        canvas.pixel(x + 4, 44, COLORS["a"])
    canvas.stamp(25, 7, ["...Y...", "..YYY..", "...K..."])
    canvas.rect(27, 54, 10, 2, "K")


def draw_smithy(canvas):
    draw_shadow(canvas, [(8, 52), (13, 49), (49, 49), (57, 53), (53, 58), (11, 58), (6, 55)])
    canvas.polygon([(8, 24), (15, 18), (49, 18), (56, 25), (55, 51),
                    (50, 56), (11, 56), (7, 50)], "K")
    canvas.polygon([(11, 26), (17, 21), (47, 21), (52, 27), (51, 49),
                    (47, 52), (14, 52), (10, 48)], "t")
    canvas.rect(13, 39, 36, 2, "s")
    canvas.line(12, 44, 21, 44, "g")
    canvas.line(43, 45, 51, 45, "g")
    canvas.line(13, 49, 50, 49, "K")

    # Broad blue-green roof with staggered metal seams.
    canvas.polygon([(6, 27), (15, 11), (50, 11), (58, 27), (53, 41), (10, 41)], "K")
    canvas.polygon([(9, 26), (17, 14), (48, 14), (55, 26), (51, 38), (13, 38)], "b")
    canvas.polygon([(10, 26), (18, 15), (32, 15), (32, 38), (14, 38)], "t")
    canvas.polygon([(32, 15), (47, 15), (54, 26), (50, 38), (32, 38)], "T")
    for y, start, end in ((19, 17, 48), (24, 13, 51), (30, 12, 52), (35, 14, 50)):
        canvas.line(start, y, end, y, "s" if y % 2 else "g")
        for x in range(start + (3 if y % 2 else 1), end, 7):
            canvas.stamp(x, y - 1, ["gg", "tt"])
    canvas.line(32, 14, 32, 38, "K")
    canvas.line(9, 27, 14, 37, "a")
    canvas.line(54, 27, 50, 37, "a")

    # A stone chimney and cap sit visibly above the roof plane.
    canvas.polygon([(41, 5), (51, 5), (53, 18), (40, 18)], "K")
    canvas.polygon([(43, 7), (49, 7), (51, 17), (42, 17)], "R")
    canvas.rect(40, 4, 13, 3, "K")
    canvas.rect(42, 4, 9, 1, "o")
    canvas.line(43, 10, 49, 10, "h")
    canvas.line(43, 14, 50, 14, "h")
    canvas.stamp(43, 18, ["..KK...", ".KccK..", "..KK..."])

    # Furnace glow, workshop door, and two blue-lit side windows.
    canvas.rect(12, 42, 8, 7, "K")
    canvas.rect(14, 43, 4, 5, "b")
    canvas.stamp(14, 44, ["oo", "oY", "oo"])
    canvas.rect(26, 40, 12, 13, "R")
    canvas.rect(28, 41, 8, 11, "h")
    canvas.rect(29, 43, 6, 9, "R")
    canvas.pixel(34, 47, COLORS["Y"])
    for x in (21, 42):
        canvas.rect(x, 43, 6, 6, "K")
        canvas.rect(x + 1, 44, 4, 4, "b")
        canvas.line(x + 3, 44, x + 3, 47, "a")
        canvas.line(x, 49, x + 6, 49, "c")

    # Exterior anvil and scattered sparks sit on the forecourt.
    canvas.stamp(8, 47, ["...K...", "..KKK..", ".KsssK.", "..KKK..", "..K.K.."])
    canvas.stamp(5, 43, [".Y.", "Y.Y"])
    canvas.stamp(17, 53, ["o", "Y"])
    canvas.line(24, 55, 40, 55, "c")


def draw_shrine_inn(canvas):
    draw_shadow(canvas, [(11, 52), (16, 49), (48, 49), (55, 54), (50, 58), (13, 57), (8, 54)])
    canvas.polygon([(15, 27), (20, 23), (44, 23), (49, 28), (49, 51),
                    (44, 55), (20, 55), (15, 51)], "K")
    canvas.polygon([(18, 29), (22, 26), (42, 26), (46, 30), (46, 50),
                    (42, 52), (22, 52), (18, 49)], "c")
    canvas.rect(20, 39, 24, 2, "g")
    canvas.line(19, 45, 45, 45, "l")
    canvas.rect(26, 37, 12, 17, "R")
    canvas.rect(28, 39, 8, 13, "h")
    canvas.rect(29, 41, 6, 11, "R")
    canvas.pixel(34, 46, COLORS["Y"])
    canvas.line(23, 53, 41, 53, "K")

    # Three flared roof tiers form a distinctive shrine silhouette.
    canvas.polygon([(31, 5), (34, 12), (53, 20), (58, 27), (53, 29),
                    (49, 27), (46, 34), (52, 39), (56, 44), (51, 46),
                    (47, 43), (44, 47), (19, 47), (16, 43), (12, 46),
                    (8, 44), (13, 39), (18, 34), (15, 27), (11, 29),
                    (6, 27), (11, 20), (28, 12)], "K")
    canvas.polygon([(31, 8), (34, 14), (51, 21), (55, 26), (49, 25),
                    (46, 23), (43, 32), (49, 38), (52, 42), (47, 41),
                    (43, 38), (41, 44), (22, 44), (20, 38), (15, 41),
                    (11, 42), (15, 38), (21, 32), (18, 23), (15, 25),
                    (9, 26), (13, 21), (29, 14)], "g")
    canvas.polygon([(17, 27), (26, 23), (37, 23), (46, 27), (43, 33),
                    (39, 31), (37, 35), (26, 35), (23, 31), (19, 34)], "b")
    canvas.polygon([(19, 28), (27, 25), (31, 25), (31, 34), (25, 34)], "t")
    canvas.polygon([(31, 25), (36, 25), (44, 28), (40, 34), (31, 34)], "T")
    canvas.line(31, 9, 31, 34, "K")
    canvas.line(12, 25, 18, 28, "a")
    canvas.line(50, 25, 44, 28, "a")

    # Ridge finial, lanterns, and shallow entrance steps.
    canvas.stamp(28, 2, ["...Y...", "..YYY..", "...K..."])
    for x in (14, 46):
        canvas.stamp(x, 35, ["..Y..", ".YfY.", "..Y.."])
    canvas.rect(25, 55, 14, 2, "K")
    canvas.rect(22, 57, 20, 2, "s")
    canvas.line(23, 59, 41, 59, "l")


def png_chunk(kind, data):
    payload = kind + data
    return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)


def write_png(path, canvas):
    rows = bytearray()
    for y in range(canvas.height):
        rows.append(0)
        start = y * canvas.width * 4
        rows.extend(canvas.pixels[start:start + canvas.width * 4])
    data = b"\x89PNG\r\n\x1a\n"
    data += png_chunk(b"IHDR", struct.pack(">IIBBBBB", canvas.width, canvas.height, 8, 6, 0, 0, 0))
    data += png_chunk(b"IDAT", zlib.compress(bytes(rows), 9))
    data += png_chunk(b"IEND", b"")
    path.write_bytes(data)


def main():
    sheet = Canvas(WIDTH, HEIGHT)
    for index, draw in enumerate((draw_cottage, draw_smithy, draw_shrine_inn)):
        frame = Canvas(FRAME, FRAME)
        draw(frame)
        for y in range(FRAME):
            source = y * FRAME * 4
            target = (y * WIDTH + index * FRAME) * 4
            sheet.pixels[target:target + FRAME * 4] = frame.pixels[source:source + FRAME * 4]
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    write_png(OUT_PNG, sheet)
    metadata = {
        "frameWidth": FRAME,
        "frameHeight": FRAME,
        "frameCount": FRAME_COUNT,
        "columns": FRAME_COUNT,
        "rows": 1,
        "anchor": {"x": 0.5, "y": 1.0},
        "buildings": [
            {"name": "cottage", "frame": 0, "type": "residence"},
            {"name": "smithy_workshop", "frame": 1, "type": "workshop"},
            {"name": "shrine_inn", "frame": 2, "type": "shrine / roadside inn"},
        ],
        "animations": {
            "cottage": {"frames": [0], "fps": 1, "loop": True},
            "smithy_workshop": {"frames": [1], "fps": 1, "loop": True},
            "shrine_inn": {"frames": [2], "fps": 1, "loop": True},
        },
        "palette": PALETTE,
        "license": "project-generated",
    }
    OUT_JSON.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {OUT_PNG.relative_to(ROOT)} ({WIDTH}x{HEIGHT}, 3 frames)")


if __name__ == "__main__":
    main()
