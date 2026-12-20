#!/usr/bin/env python3
"""Generate a hand-authored, four-direction 32x32 wayfarer sheet using stdlib only."""
import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PNG = ROOT / "assets/characters/topdown_wayfarer.png"
OUT_JSON = ROOT / "assets/characters/topdown_wayfarer.json"
FRAME = 32
COLS, ROWS = 10, 4
WIDTH, HEIGHT = FRAME * COLS, FRAME * ROWS

PALETTE = [
    "#111827", "#263445", "#3e5962", "#63827a",
    "#a9b58a", "#e5d7a8", "#f4f0d8", "#552e3a",
    "#a94c4c", "#ed8750", "#f6c45b", "#327da0",
    "#58bdba", "#7182b7", "#ad8fd1", "#eff7f0",
]
INK = {".": None}
INK.update({symbol: tuple(bytes.fromhex(value[1:])) + (255,)
            for symbol, value in zip("KstglfRhoYbapvqw", PALETTE)})
INK["r"] = tuple(bytes.fromhex(PALETTE[1][1:])) + (255,)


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


# Every view has its own pixel clusters: hair, face visibility, clothing seams,
# pack and asymmetrical details are deliberately authored per direction.
HEAD = {
    "down": [
        "....KKKKKKKK....",
        "..KKRRRRRRRRKK..",
        ".KRhRRRRRRRRhRK.",
        "KRhhhhhhhhhhhhRK",
        "KhhhhhllllhhhhK.",
        "KhhhhfffffhhhhhK",
        "KhhffflfflfhhRK.",
        ".KhhfflffflfhhK.",
        "..KhfffffffhhK..",
        "...KfffffhhK....",
        "....KfKfKfK......",
        ".....KhhK.........",
    ],
    "up": [
        "....KKKKKKKK....",
        "..KKRRRRRRRRKK..",
        ".KRhRRRRRRRRhRK.",
        "KRhhhhhhhhhhhhRK",
        "KhhhhhRRRRhhhhK.",
        "KhhRRhRRhRRhhRK.",
        "KhhRRhllhRRhhRK.",
        ".KhhRRRRRRRhhK..",
        "..KhhhRRRhhhK...",
        "...KhhhhhhhK....",
        "....KRRRRK......",
        ".....KRRK.......",
    ],
    "left": [
        ".....KKKKKK.....",
        "...KKRRRRRRK....",
        "..KRhRRRRRRRK...",
        ".KRhhhhhhhhhRK..",
        ".KhhhhhllllhhK..",
        ".KhhfffffllhRK..",
        ".KhhfffffffhK...",
        "..KhhfffffKfK...",
        "...KhfffffK.....",
        "....KfffffK......",
        ".....KfKfK........",
        "......KK..........",
    ],
    "right": [
        ".....KKKKKK.....",
        "....KRRRRRRKK...",
        "...KRhRRRRRRRK..",
        "..KRhhhhhhhhhRK.",
        "..KhhllllhhhhhK.",
        "..KRhllfffffhhK.",
        "...KhfffffffhhK",
        "....KfKfffffhhK..",
        ".....KfffffhhK...",
        "......KfffffK....",
        "........KfKfK.....",
        "..........KK......",
    ],
}

COAT = {
    "down": [
        "......KKKKKK......",
        "....KKggggggKK....",
        "...KgllggggllgK...",
        "..KggggssttggggK..",
        ".KggglstpaptslggK.",
        ".KggggstpaptsgggK.",
        ".KggllggpYpggllgK.",
        "..KgggggpYpggggK..",
        "..KggggggpgggggK..",
        "...KgggggpggggK...",
        "...KgggggpggggK...",
        "....KggggpggggK....",
        ".....KggppggK......",
    ],
    "up": [
        "......KKKKKK......",
        "....KKggggggKK....",
        "...KgllggggllgK...",
        "..KggggssttggggK..",
        ".KggggsttttsggggK.",
        ".KgggsggggggsgggK.",
        ".KggsgbYbggsggggK.",
        "..KggsgbbbsggggK..",
        "..KgggggbggggggK..",
        "...KgggggbggggK...",
        "...KgggggbggggK...",
        "....KggggggggK.....",
        ".....KggggggK.......",
    ],
    "left": [
        "........KKKKK.....",
        ".....KKgggggKK....",
        "...KKgllggggggK...",
        "..KggggssttggggK..",
        ".KggglstpaptsgggK..",
        ".KggggstpaptsgggK..",
        "..KgggggpYpggggK...",
        "...KgggggpggggK....",
        "...KgggggpggggK....",
        "....KggggppggK.....",
        ".....KgggpgK........",
        "......KgggK..........",
    ],
    "right": [
        ".....KKKKK.........",
        "....KKgggggKK.......",
        "...KggggggllgKK.....",
        "..KggggsttggggK.....",
        "..KgggstpaptslggK...",
        "..KgggstpaptsgggK...",
        "...KggggpYpggggK....",
        "....KggggpggggK.....",
        "....KggggpggggK.....",
        ".....KggppggK.......",
        "......KgpggK.........",
        ".......KggK...........",
    ],
}

ARMS = {
    "down": [
        "KggK........KggK",
        "KglK........KlgK",
        "KglK........KlgK",
        ".KfK........KfK.",
    ],
    "up": [
        "KggK........KggK",
        "KggK......KggK",
        "KglK........KlgK",
        ".KfK........KfK.",
    ],
    "left": [
        "KggK................",
        "KglK................",
        ".KfK................",
    ],
    "right": [
        "................KggK",
        "................KlgK",
        ".................KfK",
    ],
}

SHADOW = [
    "......KKKKKKKKKK......",
    "...KKssssssssssssKK...",
    "......KKKKKKKKKK......",
]

LEGS = {
    "down": [
        ["....KKK....KKK....", "...KsstK..KtssK...",
         "...KsstK..KtssK...", "...KssK....KssK....",
         "....KK......KK......", "...KRRK....KRRK.....", "..KRRRRK..KRRRRK...."],
        ["....KKK....KKK....", "...KsstK..KtssK...",
         "..KsstK....KtssK...", "..KssK......KssK...",
         ".KKK...........KKK..", "KRRRK.........KRRRK.", "KRRRRK.......KRRRRK."],
        ["....KKK....KKK....", "..KsstK....KtssK...",
         "..KsstK....KtssK...", "..KssK......KssK...",
         "...KK..........KK...", "...KRRK......KRRK...", "..KRRRRK....KRRRRK.."],
    ],
    "up": [
        ["....KKK....KKK....", "...KsstK..KtssK...",
         "...KsstK..KtssK...", "...KssK....KssK....",
         "....KK......KK......", "...KRRK....KRRK.....", "..KRRRRK..KRRRRK...."],
        ["....KKK....KKK....", "...KsstK..KtssK...",
         "..KsstK....KtssK...", "..KssK......KssK...",
         ".KKK...........KKK..", "KRRRK.........KRRRK.", "KRRRRK.......KRRRRK."],
        ["....KKK....KKK....", "..KsstK....KtssK...",
         "..KsstK....KtssK...", "..KssK......KssK...",
         "...KK..........KK...", "...KRRK......KRRK...", "..KRRRRK....KRRRRK.."],
    ],
}


def draw_frame(sheet, direction, row, col):
    frame = Canvas(FRAME, FRAME)
    idle = col < 4
    phase = col if idle else col - 4
    bob = (0, 0, 1, 0)[phase] if idle else (0, 1, 1, 0, -1, -1)[phase]
    frame.stamp(4, 27, SHADOW)

    leg_phase = 0 if idle else (1 if phase in (0, 1) else 2 if phase in (2, 3) else 1)
    leg_rows = LEGS["down" if direction in ("down", "up") else "down"][leg_phase]
    frame.stamp(7 if direction in ("down", "up") else 8, 21 + max(0, bob), leg_rows)

    # Side profiles have independently shaped hems and feet rather than mirrored art.
    if direction == "left":
        frame.stamp(5, 15 + bob, [
            "....KKKKKKKKKKK....",
            "..KKggggggggggggK...",
            ".KggllgggggggggggK..",
            "KggggsttggggggggggK.",
            "KgggstpaptsggggggK..",
            ".KgggggpYpgggggK....",
            "..KgggggpgggK.....",
            "...KggggpggK.........",
            "....KgggKK............",
        ])
    elif direction == "right":
        frame.stamp(7, 15 + bob, [
            "....KKKKKKKKKKK....",
            "...KggggggggggggKK..",
            "..KggggggggggggllgK.",
            ".KggggggggggggsttggK",
            "..KggggggstpaptsgggK",
            "....KgggggpYpggggK..",
            ".....KggggpggggK.....",
            "........KggpggK.......",
            "..........KKggK........",
        ])
    else:
        coat = COAT[direction]
        frame.stamp(6, 14 + bob, coat)
        frame.stamp(6, 17 + bob, ARMS[direction])
    frame.stamp(8 if direction in ("down", "up") else (4 if direction == "left" else 10),
                4 + bob, HEAD[direction])

    # A tiny clasp, collar glint, and per-frame hem stitch keep idle frames alive.
    if direction == "down":
        frame.stamp(14 + (1 if phase % 2 else 0), 19 + bob, ["Y", "f", "Y"])
        frame.stamp(9, 24 + bob, [".g...g."])
    elif direction == "up":
        frame.stamp(15, 17 + bob, ["b", "Y", "b"])
    elif direction == "left":
        frame.stamp(11, 19 + bob, ["Yf"])
    else:
        frame.stamp(13, 19 + bob, ["fY"])

    # Add a different swinging satchel flap on the two side views.
    if direction == "left":
        frame.stamp(6, 21 + bob, ["KR", "Rr", ".R"])
    elif direction == "right":
        frame.stamp(22, 21 + bob, ["KR", "rR", "R."])

    for y in range(FRAME):
        source = (y * FRAME) * 4
        sheet.pixels[((row * FRAME + y) * WIDTH + col * FRAME) * 4:
                     ((row * FRAME + y) * WIDTH + col * FRAME) * 4 + FRAME * 4] = \
            frame.pixels[source:source + FRAME * 4]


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
    for row, direction in enumerate(directions):
        base = row * COLS
        animations[f"idle_{direction}"] = {
            "frames": list(range(base, base + 4)), "fps": 5, "loop": True,
        }
        animations[f"walk_{direction}"] = {
            "frames": list(range(base + 4, base + 10)), "fps": 8, "loop": True,
        }
        for col in range(COLS):
            draw_frame(sheet, direction, row, col)
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    write_png(OUT_PNG, sheet)
    metadata = {
        "frameWidth": FRAME,
        "frameHeight": FRAME,
        "frameCount": COLS * ROWS,
        "columns": COLS,
        "rows": ROWS,
        "directions": {
            "down": {"row": 0, "facing": "front"},
            "left": {"row": 1, "facing": "left profile"},
            "right": {"row": 2, "facing": "right profile"},
            "up": {"row": 3, "facing": "back"},
        },
        "animations": animations,
        "anchor": {"x": 0.5, "y": 0.88},
        "palette": PALETTE,
        "license": "project-generated",
    }
    OUT_JSON.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {OUT_PNG.relative_to(ROOT)} ({WIDTH}x{HEIGHT}, 40 frames)")


if __name__ == "__main__":
    main()
