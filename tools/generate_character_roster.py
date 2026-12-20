#!/usr/bin/env python3
import json
import os
import struct
import zlib

FRAME_WIDTH = 48
FRAME_HEIGHT = 64
COLUMNS = 24
ROWS = 8
DIRECTIONS = ['down', 'down_right', 'right', 'up_right', 'up', 'up_left', 'left', 'down_left']

ROSTER = [
    ('fire', 'male', '#ef7136', '#5a2a20', 'knight', '#b94d32'),
    ('fire', 'female', '#ef7136', '#7a3427', 'ranged', '#d66b45'),
    ('water', 'male', '#55aee5', '#243d62', 'tank', '#3d83aa'),
    ('water', 'female', '#55aee5', '#31506f', 'assassin', '#4b91b7'),
    ('earth', 'male', '#a7a05e', '#4b5032', 'ranged', '#7f7b49'),
    ('earth', 'female', '#a7a05e', '#65633e', 'knight', '#8c874f'),
    ('wind', 'male', '#88c4a0', '#315b4b', 'assassin', '#5d9877'),
    ('wind', 'female', '#88c4a0', '#47745f', 'tank', '#6aa187'),
]

OUTLINE = (28, 25, 27, 255)
BOOT = (50, 43, 40, 255)
PANTS = (44, 54, 55, 255)
SKIN_MALE = (198, 149, 112, 255)
SKIN_FEMALE = (218, 169, 130, 255)
HAIR_MALE = (62, 42, 38, 255)
HAIR_FEMALE = (82, 49, 58, 255)
WHITE = (244, 235, 205, 255)
BLACK = (18, 18, 24, 255)


def hex_rgba(value):
    value = value.lstrip('#')
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), 255)


def make_png(width, height, pixels):
    def chunk(kind, data):
        part = kind + data
        return struct.pack('!I', len(data)) + part + struct.pack('!I', zlib.crc32(part) & 0xffffffff)
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride:(y + 1) * stride])
    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('!IIBBBBB', width, height, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(bytes(raw), 9))
            + chunk(b'IEND', b''))


def set_px(pixels, width, height, x, y, color):
    if 0 <= x < width and 0 <= y < height:
        i = (y * width + x) * 4
        pixels[i:i + 4] = bytes(color)


def rect(pixels, width, height, x0, y0, x1, y1, color):
    for y in range(max(0, y0), min(height, y1 + 1)):
        for x in range(max(0, x0), min(width, x1 + 1)):
            set_px(pixels, width, height, x, y, color)


def box(pixels, width, height, x0, y0, x1, y1, fill, border=OUTLINE):
    rect(pixels, width, height, x0, y0, x1, y1, border)
    rect(pixels, width, height, x0 + 1, y0 + 1, x1 - 1, y1 - 1, fill)


def draw_character(pixels, sw, sh, ox, oy, accent, accent_dark, gender, class_id, direction, action, frame):
    cx = ox + 24
    bob = 1 if action in ('walk', 'run') and frame % 2 else 0
    if action == 'dodge':
        bob = -2
    if action == 'death':
        bob = 5
    ground = oy + 58 - bob
    side = direction in ('left', 'right')
    back = direction in ('up', 'up_left', 'up_right')
    facing_right = direction in ('right', 'down_right', 'up_right')
    facing_left = direction in ('left', 'down_left', 'up_left')
    shift = 2 if side or direction.endswith('right') else -2 if side or direction.endswith('left') else 0
    stride = 3 if action in ('walk', 'run') and frame % 2 else 0

    # Ground shadow
    rect(pixels, sw, sh, cx - 13, ground + 2, cx + 13, ground + 5, (32, 37, 35, 150))

    if action == 'death':
        rect(pixels, sw, sh, cx - 17, ground - 3, cx + 18, ground + 2, OUTLINE)
        rect(pixels, sw, sh, cx - 15, ground - 2, cx + 16, ground, PANTS)
        rect(pixels, sw, sh, cx - 15, ground - 12, cx - 5, ground - 5, accent_dark)
        return

    # Legs and boots
    left_leg = cx - 9 - stride
    right_leg = cx + 2 + stride
    box(pixels, sw, sh, left_leg - 2, oy + 42 - bob, left_leg + 5, oy + 57 - bob, PANTS)
    box(pixels, sw, sh, right_leg - 2, oy + 42 - bob, right_leg + 5, oy + 57 - bob, PANTS)
    rect(pixels, sw, sh, left_leg - 3, oy + 56 - bob, left_leg + 6, oy + 59 - bob, BOOT)
    rect(pixels, sw, sh, right_leg - 3, oy + 56 - bob, right_leg + 6, oy + 59 - bob, BOOT)

    # Arms behind the torso
    arm_lift = 5 if action in ('attack', 'skill') else 0
    if not back:
        box(pixels, sw, sh, cx - 15 - shift, oy + 31 - arm_lift, cx - 9 - shift, oy + 44, SKIN_MALE)
        box(pixels, sw, sh, cx + 9 + shift, oy + 31 - arm_lift, cx + 15 + shift, oy + 44, SKIN_FEMALE if gender == 'female' else SKIN_MALE)

    # Torso, tunic, belt and sash
    box(pixels, sw, sh, cx - 11, oy + 27 - bob, cx + 11, oy + 45 - bob, accent_dark)
    rect(pixels, sw, sh, cx - 8, oy + 29 - bob, cx + 8, oy + 42 - bob, accent)
    rect(pixels, sw, sh, cx - 9, oy + 40 - bob, cx + 9, oy + 44 - bob, OUTLINE)
    rect(pixels, sw, sh, cx - 7, oy + 40 - bob, cx + 7, oy + 42 - bob, accent_dark)
    rect(pixels, sw, sh, cx - 2, oy + 29 - bob, cx + 2, oy + 40 - bob, WHITE)
    rect(pixels, sw, sh, cx - 7, oy + 36 - bob, cx + 7, oy + 38 - bob, accent_dark)

    # Neck and head
    rect(pixels, sw, sh, cx - 4, oy + 24 - bob, cx + 4, oy + 29 - bob, SKIN_FEMALE if gender == 'female' else SKIN_MALE)
    head_y = oy + 10 - bob
    head_x = cx - 8 + (2 if facing_right else -2 if facing_left else 0)
    box(pixels, sw, sh, head_x - 2, head_y - 2, head_x + 18, head_y + 17,
        SKIN_FEMALE if gender == 'female' else SKIN_MALE)

    # Hair and elemental crest
    hair = HAIR_FEMALE if gender == 'female' else HAIR_MALE
    rect(pixels, sw, sh, head_x - 2, head_y - 4, head_x + 18, head_y + 3, hair)
    rect(pixels, sw, sh, head_x - 2, head_y - 1, head_x + 1, head_y + 10, hair)
    if gender == 'female':
        rect(pixels, sw, sh, head_x + 14, head_y - 1, head_x + 18, head_y + 13, hair)
        rect(pixels, sw, sh, head_x - 4, head_y + 5, head_x - 1, head_y + 12, hair)
    else:
        rect(pixels, sw, sh, head_x - 1, head_y - 4, head_x + 4, head_y + 1, hair)

    crest_x = cx
    if direction in ('down_right', 'right'):
        crest_x = cx + 5
    elif direction in ('down_left', 'left'):
        crest_x = cx - 5
    rect(pixels, sw, sh, crest_x - 3, head_y - 7, crest_x + 3, head_y - 3, accent)
    rect(pixels, sw, sh, crest_x - 1, head_y - 9, crest_x + 1, head_y - 5, WHITE)

    # Face
    if not back:
        eye_y = head_y + 7
        if side:
            eye_x = head_x + (14 if facing_right else 1)
        elif facing_right:
            eye_x = head_x + 12
        elif facing_left:
            eye_x = head_x + 3
        else:
            eye_x = head_x + 4
        set_px(pixels, sw, sh, eye_x, eye_y, BLACK)
        if not side:
            set_px(pixels, sw, sh, eye_x + 7, eye_y, BLACK)
        rect(pixels, sw, sh, head_x + 6, head_y + 13, head_x + 10, head_y + 13,
             (142, 84, 70, 255))

    # Class equipment
    if class_id == 'ranged':
        staff_x = cx + (15 if facing_right else -15)
        rect(pixels, sw, sh, staff_x - 1, oy + 12, staff_x + 1, oy + 50, OUTLINE)
        rect(pixels, sw, sh, staff_x - 4, oy + 9, staff_x + 4, oy + 15, accent)
        rect(pixels, sw, sh, staff_x - 1, oy + 11, staff_x + 1, oy + 13, WHITE)
    elif class_id == 'tank':
        shield_x = cx + (13 if facing_right else -13)
        box(pixels, sw, sh, shield_x - 7, oy + 28, shield_x + 7, oy + 46, accent_dark)
        rect(pixels, sw, sh, shield_x - 1, oy + 31, shield_x + 1, oy + 43, accent)
    elif class_id == 'assassin':
        blade_x = cx + (15 if facing_right else -15)
        rect(pixels, sw, sh, blade_x - 1, oy + 34, blade_x + 1, oy + 48, OUTLINE)
        rect(pixels, sw, sh, blade_x - 1, oy + 33, blade_x + 1, oy + 36, accent)
    else:
        sword_x = cx + (16 if facing_right else -16)
        rect(pixels, sw, sh, sword_x - 1, oy + 22, sword_x + 1, oy + 50, OUTLINE)
        rect(pixels, sw, sh, sword_x - 1, oy + 23, sword_x + 1, oy + 45, WHITE)
        rect(pixels, sw, sh, cx - 2, oy + 47, cx + 2, oy + 49, accent)

    # Action details
    if action in ('attack', 'skill'):
        slash_x = cx + (18 if facing_right else -18)
        rect(pixels, sw, sh, slash_x - 5, oy + 26, slash_x + 5, oy + 28, accent)
        rect(pixels, sw, sh, slash_x - 8, oy + 31, slash_x + 8, oy + 32, accent)
    if action == 'dodge':
        rect(pixels, sw, sh, cx - 16, ground - 2, cx + 16, ground + 1, accent_dark)
    if action == 'hurt':
        rect(pixels, sw, sh, cx - 13, oy + 21, cx - 9, oy + 25, WHITE)
        rect(pixels, sw, sh, cx + 9, oy + 21, cx + 13, oy + 25, WHITE)
    if action == 'interact':
        rect(pixels, sw, sh, cx - 3, oy + 4, cx + 3, oy + 7, accent)


def generate_roster(root):
    sheet_width = FRAME_WIDTH * COLUMNS
    sheet_height = FRAME_HEIGHT * ROWS
    os.makedirs(os.path.join(root, 'assets', 'characters'), exist_ok=True)
    action_columns = {
        'idle': [0, 1],
        'walk': [2, 3, 4, 5],
        'run': [6, 7, 8, 9],
        'attack': [10, 11, 12, 13],
        'skill': [14, 15, 16],
        'dodge': [17, 18],
        'hurt': [19],
        'death': [20, 21],
        'interact': [22, 23],
    }
    for element, gender, color, dark, class_id, accent2 in ROSTER:
        pixels = bytearray(sheet_width * sheet_height * 4)
        accent = hex_rgba(color)
        accent_dark = hex_rgba(accent2)
        for row, direction in enumerate(DIRECTIONS):
            for action, columns in action_columns.items():
                for frame_index, column in enumerate(columns):
                    ox = column * FRAME_WIDTH
                    oy = row * FRAME_HEIGHT
                    draw_character(pixels, sheet_width, sheet_height, ox, oy,
                                   accent, accent_dark, gender, class_id,
                                   direction, action, frame_index)

        png_path = os.path.join(root, 'assets', 'characters', f'{element}_{gender}_48x64.png')
        with open(png_path, 'wb') as output:
            output.write(make_png(sheet_width, sheet_height, bytes(pixels)))

        animations = {}
        for row, direction in enumerate(DIRECTIONS):
            for action, columns in action_columns.items():
                frames = [row * COLUMNS + column for column in columns]
                fps = 8 if action in ('walk', 'run') else 10 if action in ('attack', 'skill') else 5
                animations[f'{action}_{direction}'] = {
                    'frames': frames,
                    'fps': fps,
                    'loop': action in ('idle', 'walk', 'run')
                }

        metadata = {
            'name': f'{element.title()} {gender.title()} adventurer',
            'frameWidth': FRAME_WIDTH,
            'frameHeight': FRAME_HEIGHT,
            'frameCount': COLUMNS * ROWS,
            'columns': COLUMNS,
            'rows': ROWS,
            'anchor': {'x': 0.5, 'y': 0.92},
            'directions': {direction: {'row': row} for row, direction in enumerate(DIRECTIONS)},
            'animations': animations,
            'palette': [color, dark, accent2, '#1e1b1f', '#c8a472', '#f4ebcd'],
            'license': 'project-generated'
        }
        json_path = os.path.splitext(png_path)[0] + '.json'
        with open(json_path, 'w', encoding='utf-8') as output:
            json.dump(metadata, output, ensure_ascii=False, indent=2)
        print(f'Generated {png_path}')


if __name__ == '__main__':
    generate_roster(os.getcwd())
