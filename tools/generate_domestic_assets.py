#!/usr/bin/env python3
import json
import os
import struct
import zlib

FRAME_WIDTH = 48
FRAME_HEIGHT = 48
COLUMNS = 4
ROWS = 8
DIRECTIONS = ['down', 'left', 'right', 'up']


def png(width, height, pixels):
    def chunk(kind, data):
        part = kind + data
        return struct.pack('!I', len(data)) + part + struct.pack('!I', zlib.crc32(part) & 0xffffffff)
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * width * 4:(y + 1) * width * 4])
    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('!IIBBBBB', width, height, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(bytes(raw), 9))
            + chunk(b'IEND', b''))


def set_px(pixels, sw, sh, x, y, color):
    if 0 <= x < sw and 0 <= y < sh:
        i = (y * sw + x) * 4
        pixels[i:i + 4] = bytes(color)


def rect(pixels, sw, sh, x0, y0, x1, y1, color):
    for y in range(max(0, y0), min(sh, y1 + 1)):
        for x in range(max(0, x0), min(sw, x1 + 1)):
            set_px(pixels, sw, sh, x, y, color)


def draw(pixels, sw, sh, ox, oy, kind, direction, action, frame):
    outline = (42, 38, 38, 255)
    shade = (91, 78, 69, 255)
    wool = (214, 205, 174, 255) if kind == 'sheep' else (157, 132, 91, 255)
    accent = (91, 76, 62, 255) if kind == 'sheep' else (82, 95, 61, 255)
    bob = 1 if action == 'walk' and frame else 0
    cx = ox + 24
    ground = oy + 43 - bob
    rect(pixels, sw, sh, cx - 15, ground + 2, cx + 15, ground + 4, (31, 36, 34, 150))

    side = direction in ('left', 'right')
    back = direction == 'up'
    face_right = direction == 'right'
    face_left = direction == 'left'

    # Legs
    stride = 3 if action == 'walk' and frame else 0
    rect(pixels, sw, sh, cx - 12 - stride, oy + 30, cx - 7 - stride, oy + 42, outline)
    rect(pixels, sw, sh, cx + 7 + stride, oy + 30, cx + 12 + stride, oy + 42, outline)
    rect(pixels, sw, sh, cx - 11 - stride, oy + 35, cx - 8 - stride, oy + 40, accent)
    rect(pixels, sw, sh, cx + 8 + stride, oy + 35, cx + 11 + stride, oy + 40, accent)

    # Body
    rect(pixels, sw, sh, cx - 17, oy + 18, cx + 17, oy + 35, outline)
    rect(pixels, sw, sh, cx - 15, oy + 20, cx + 15, oy + 33, wool)
    rect(pixels, sw, sh, cx - 12, oy + 23, cx + 12, oy + 31, (229, 219, 188, 255) if kind == 'sheep' else accent)

    # Head
    head_x = cx - 7 + (5 if face_right else -5 if face_left else 0)
    rect(pixels, sw, sh, head_x - 3, oy + 12, head_x + 9, oy + 27, outline)
    rect(pixels, sw, sh, head_x - 1, oy + 14, head_x + 7, oy + 24, shade)
    if kind == 'sheep':
        rect(pixels, sw, sh, head_x - 4, oy + 10, head_x + 10, oy + 16, wool)
    if not back:
        eye_x = head_x + (6 if face_right else 1 if face_left else 2)
        set_px(pixels, sw, sh, eye_x, oy + 18, (20, 20, 24, 255))
        if not side:
            set_px(pixels, sw, sh, eye_x + 5, oy + 18, (20, 20, 24, 255))
    # Horns/ears
    rect(pixels, sw, sh, head_x - 5, oy + 13, head_x - 2, oy + 16, outline)
    rect(pixels, sw, sh, head_x + 8, oy + 13, head_x + 11, oy + 16, outline)


def generate(root):
    width = FRAME_WIDTH * COLUMNS
    height = FRAME_HEIGHT * ROWS
    pixels = bytearray(width * height * 4)
    for row, kind in enumerate(['goat'] * 4 + ['sheep'] * 4):
        direction = DIRECTIONS[row % 4]
        for action, columns in {'idle': [0, 1], 'walk': [2, 3]}.items():
            for frame_index, column in enumerate(columns):
                ox = column * FRAME_WIDTH
                oy = row * FRAME_HEIGHT
                draw(pixels, width, height, ox, oy, kind, direction, action, frame_index)
    os.makedirs(os.path.join(root, 'assets', 'animals'), exist_ok=True)
    png_path = os.path.join(root, 'assets', 'animals', 'domestic_oblique.png')
    with open(png_path, 'wb') as output:
        output.write(png(width, height, bytes(pixels)))
    animations = {}
    for row, kind in enumerate(['goat'] * 4 + ['sheep'] * 4):
        direction = DIRECTIONS[row % 4]
        for action, columns in {'idle': [0, 1], 'walk': [2, 3]}.items():
            frames = [row * COLUMNS + column for column in columns]
            animations[f'{action}_{kind}_{direction}'] = {
                'frames': frames,
                'fps': 2 if action == 'idle' else 8,
                'loop': True
            }
    metadata = {
        'name': 'Oblique domestic animals',
        'frameWidth': FRAME_WIDTH,
        'frameHeight': FRAME_HEIGHT,
        'frameCount': COLUMNS * ROWS,
        'columns': COLUMNS,
        'rows': ROWS,
        'anchor': {'x': 0.5, 'y': 0.92},
        'animations': animations,
        'palette': ['#d6cdb4', '#9d845b', '#5b4c3e', '#2a2a24'],
        'license': 'project-generated'
    }
    json_path = os.path.splitext(png_path)[0] + '.json'
    with open(json_path, 'w', encoding='utf-8') as output:
        json.dump(metadata, output, ensure_ascii=False, indent=2)
    print(f'Generated {png_path}')


if __name__ == '__main__':
    generate(os.getcwd())
