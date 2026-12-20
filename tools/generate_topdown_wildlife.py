#!/usr/bin/env python3
"""Generate an original compact hare-and-deer sheet with the Python standard library."""
import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PNG = ROOT / "assets/animals/topdown_wildlife.png"
OUT_JSON = ROOT / "assets/animals/topdown_wildlife.json"
CELL = 24
COLS, ROWS = 4, 8
WIDTH, HEIGHT = CELL * COLS, CELL * ROWS

PALETTE = [
    "#111827", "#263445", "#3e5962", "#63827a",
    "#a9b58a", "#e5d7a8", "#f4f0d8", "#552e3a",
    "#a94c4c", "#ed8750", "#f6c45b", "#327da0",
    "#58bdba", "#7182b7", "#ad8fd1", "#eff7f0",
]
INK = {".": None}
INK.update({
    symbol: tuple(bytes.fromhex(color[1:])) + (255,)
    for symbol, color in zip("KstglcfRhoYbapvq", PALETTE)
})


class Canvas:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.pixels = bytearray(width * height * 4)

    def pixel(self, x, y, color):
        if 0 <= x < self.width and 0 <= y < self.height:
            offset = (y * self.width + x) * 4
            self.pixels[offset:offset + 4] = bytes(color)

    def stamp(self, x, y, rows):
        for dy, row in enumerate(rows):
            for dx, symbol in enumerate(row):
                color = INK[symbol]
                if color is not None:
                    self.pixel(x + dx, y + dy, color)


SHADOW = [
    ".....KKKKKKKK.....",
    "...KKssssssssKK...",
    ".....KKKKKKKK.....",
]

# Each animal and facing has individually drawn silhouette, markings, and
# facial/antler/ear details; side art is not made by mirroring another view.
ART = {
    "hare": {
        "down": [
            (5, 1, [
                "...KK..KK...",
                "..KllK.KllK.",
                "..KllK.KllK.",
                "...KllKllK..",
                "....KKKK....",
            ]),
            (5, 5, [
                "....KKKKKK....",
                "..KKllllllKK..",
                ".Kllcccllll llK.".replace(" ", ""),
                "KlllcllclllllllK",
                "KlllcflcflclllK.",
                ".KlllllfllllK...",
                "..KKllllllKK....",
                "....KllKllK.....",
            ]),
            (4, 12, [
                "....KKKKKKKK....",
                "..KKllllllllKK..",
                ".KlllcccllccclK.",
                "KlllllclllllllK.",
                "KllKllKKllKllK..",
                ".KllK......KllK.",
                "..KK..........KK",
            ]),
            (8, 8, ["K", ".", "K"]),
            (14, 8, ["K", ".", "K"]),
            (11, 10, ["h"]),
            (8, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (14, 20, ["..KK..", ".KRRK.", ".KRRK."]),
        ],
        "up": [
            (5, 1, [
                "...KK..KK...",
                "..KllK.KllK.",
                "..KllK.KllK.",
                "...KllKllK..",
                "....KKKK....",
            ]),
            (5, 5, [
                "....KKKKKK....",
                "..KKllllllKK..",
                ".KllllllKlllK..",
                "KlllKllllll llK".replace(" ", ""),
                "KllllllllllllK.",
                ".KllKllllKllK...",
                "..KKllllllKK....",
                "....KllKllK.....",
            ]),
            (4, 12, [
                "....KKKKKKKK....",
                "..KKllllllllKK..",
                ".KlllKllllKlllK.",
                "KllllllKlllllllK",
                "KllKllllllllKllK",
                ".KllK......KllK.",
                "..KK..........KK",
            ]),
            (9, 17, ["...KK...", "..KffK..", "...KK..."]),
            (8, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (14, 20, ["..KK..", ".KRRK.", ".KRRK."]),
        ],
        "left": [
            (3, 10, [
                "........KKKKK...",
                ".....KKKlllllKK.",
                "...KKllllclllllK",
                "..KlllllclflclK..",
                ".KllllllcllllK...",
                "KllllllKKKKK.....",
                ".KllllK..........",
                "..KKKK...........",
            ]),
            (7, 4, [
                "....KK...",
                "...KllK..",
                "...KllK..",
                "....KK...",
            ]),
            (6, 13, [
                ".....KKKKKKKK...",
                "...KKllllllllKK.",
                "..KllllKlllllllK.",
                ".KllllllKKlllllK..",
                "KllKllK....KllK...",
                ".KllK........KK...",
            ]),
            (1, 13, ["K", "f", "K"]),
            (4, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (15, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (18, 12, ["..KK", ".KffK", "..KK"]),
        ],
        "right": [
            (16, 10, [
                "...KKKKK........",
                ".KKlllllKKK.....",
                "KllllllcllllKK...",
                "..KclflcllllllK..",
                "...KllllclllllllK",
                ".....KKKKKllllllK",
                "..........KllllK.",
                "...........KKKK..",
            ]),
            (13, 4, [
                "...KK....",
                "..KllK...",
                "..KllK...",
                "...KK....",
            ]),
            (10, 13, [
                "...KKKKKKKK.....",
                ".KKllllllllKK...",
                ".KlllllllKllllK..",
                "..KllllllKKlllllK.",
                "...KllK....KllKllK",
                "...KK........KllK.",
            ]),
            (21, 13, ["K", "f", "K"]),
            (4, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (15, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (3, 12, ["KK..", "KffK", "KK.."]),
        ],
    },
    "deer": {
        "down": [
            (3, 1, [
                "....KK..KK....",
                "...KooK.KooK...",
                "..KohhK.KhhoK..",
                "..KohhK.KhhoK..",
                "...KhhKKhhK....",
            ]),
            (7, 5, [
                "....KKKKKK....",
                "..KKhhhhh hKK..".replace(" ", ""),
                ".KhhhooooohhhK.",
                "KhhooooooooohhK",
                "KhhcffffcchhhK.",
                ".KhhhhhYhhhhK...",
                "..KhhhhhhhhK.....",
            ]),
            (4, 11, [
                "....KKKKKKKK....",
                "..KKhhhhhhhhKK..",
                ".KhhhccchhhchhK.",
                "KhhhhhoohhhhhhhK",
                "KhhhoohhhoohhhK..",
                ".KhhK......KhhK.",
                "..KK..........KK",
            ]),
            (10, 9, ["K", "f", "K"]),
            (15, 9, ["K", "f", "K"]),
            (13, 11, ["o"]),
            (8, 18, ["..KK..", ".KRRK.", ".KRRK."]),
            (14, 18, ["..KK..", ".KRRK.", ".KRRK."]),
        ],
        "up": [
            (3, 1, [
                "....KK..KK....",
                "...KooK.KooK...",
                "..KohhK.KhhoK..",
                "..KohhK.KhhoK..",
                "...KhhKKhhK....",
            ]),
            (7, 5, [
                "....KKKKKK....",
                "..KKhhhhhhKK..",
                ".KhhhhhhhhhhK.",
                "Khhohhhhhhh ohhK".replace(" ", ""),
                "KhhohhhhhhhhhhK",
                ".KhhhhYhhhhhK...",
                "..KKhhhhhhKK....",
            ]),
            (4, 11, [
                "....KKKKKKKK....",
                "..KKhhhhhhhhKK..",
                ".KhhhKhhhhhKhhK.",
                "KhhhhhKhhKhhhhhK",
                "KhhhhhhhhhhhhhK.",
                ".KhhK......KhhK.",
                "..KK..........KK",
            ]),
            (11, 12, ["....c....", "...ccc...", "....c...."]),
            (8, 18, ["..KK..", ".KRRK.", ".KRRK."]),
            (14, 18, ["..KK..", ".KRRK.", ".KRRK."]),
        ],
        "left": [
            (1, 1, [
                "........KK..",
                "......KKooK.",
                ".....KohhK...",
                "....KohhK....",
                "...KhhKK.....",
            ]),
            (4, 7, [
                "......KKKKKKK...",
                "...KKhhhhhhhhKK.",
                "..KhhhooooooohhhK",
                ".KhhhooocffffhhK..",
                "KhhhoooooYhhhhhK..",
                ".KhhhhhhhhhhhhhK...",
            ]),
            (6, 12, [
                "........KKKKKKKK..",
                "....KKKhhhhhhhhKK.",
                "...KhhhhhccchhhhK.",
                "..KhhhhhhhhhhhhhK..",
                ".KhhKhhK....KhhK....",
                "..KK..KK....KK..KK..",
            ]),
            (3, 9, ["K", "f", "K"]),
            (2, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (17, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (19, 13, ["..KK.", ".KffK", "..KK."]),
        ],
        "right": [
            (11, 1, [
                "..KK........",
                ".KooKK......",
                "...KohhK.....",
                "....KohhK....",
                ".....KKhhK...",
            ]),
            (3, 7, [
                "...KKKKKKK.....",
                ".KKhhhhhhhhKK...",
                "KhhhooooooohhhK..",
                "..KhhffffcooohhK.",
                "..KhhhhYooooohhhK",
                "...KhhhhhhhhhhhK.",
            ]),
            (2, 12, [
                "..KKKKKKKK........",
                ".KKhhhhhhhhKKK....",
                ".KhhhhccchhhhhK...",
                "..KhhhhhhhhhhhhK...",
                "....KhhK....KhhK...",
                "..KK..KK....KK..KK..",
            ]),
            (20, 9, ["K", "f", "K"]),
            (2, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (17, 20, ["..KK..", ".KRRK.", ".KRRK."]),
            (2, 13, ["KK..", "KffK", "KK.."]),
        ],
    },
}


def draw_frame(sheet, animal, direction, row, col):
    frame = Canvas(CELL, CELL)
    frame.stamp(3, 20, SHADOW)
    idle = col < 2
    phase = col if idle else col - 2
    # Idle figures gently bob; walking shifts the body and alternates the feet.
    bob = (0, 1)[phase] if idle else (0, -1)[phase]
    stride = 0 if idle else (-1 if phase == 0 else 1)
    for x, y, art in ART[animal][direction]:
        shift = stride if y >= 11 else 0
        frame.stamp(x + shift, y + bob, art)
    if not idle:
        if animal == "hare":
            accent = ["..KK..", ".KRRK.", "..KK.."] if phase == 0 else ["..KK..", "KRRK..", "..KK.."]
        else:
            accent = ["..KK..", ".KRRK.", "..KK.."] if phase == 0 else ["..KK..", "..KRRK.", "..KK.."]
        frame.stamp(8 if direction in ("down", "up") else (5 if direction == "left" else 13),
                    19, accent)

    x0, y0 = col * CELL, row * CELL
    for y in range(CELL):
        source = y * CELL * 4
        target = ((y0 + y) * WIDTH + x0) * 4
        sheet.pixels[target:target + CELL * 4] = frame.pixels[source:source + CELL * 4]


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
    directions = ("down", "left", "right", "up")
    animations = {}
    rows = {}
    row = 0
    for animal in ("hare", "deer"):
        rows[animal] = {}
        for direction in directions:
            rows[animal][direction] = row
            base = row * COLS
            animations[f"idle_{animal}_{direction}"] = {
                "frames": [base, base + 1], "fps": 4, "loop": True,
            }
            animations[f"walk_{animal}_{direction}"] = {
                "frames": [base + 2, base + 3], "fps": 7, "loop": True,
            }
            for col in range(COLS):
                draw_frame(sheet, animal, direction, row, col)
            row += 1
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    write_png(OUT_PNG, sheet)
    metadata = {
        "frameWidth": CELL,
        "frameHeight": CELL,
        "frameCount": ROWS * COLS,
        "columns": COLS,
        "rows": ROWS,
        "rowOrder": [
            {"species": animal, "direction": direction, "row": rows[animal][direction]}
            for animal in ("hare", "deer") for direction in directions
        ],
        "directions": {
            "down": "front",
            "left": "left profile",
            "right": "right profile",
            "up": "back",
        },
        "species": ["hare", "deer"],
        "animations": animations,
        "anchor": {"x": 0.5, "y": 0.92},
        "palette": PALETTE,
        "license": "project-generated",
    }
    OUT_JSON.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {OUT_PNG.relative_to(ROOT)} ({WIDTH}x{HEIGHT}, 32 frames)")


if __name__ == "__main__":
    main()
