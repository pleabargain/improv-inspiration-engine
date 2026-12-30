# Draw public/assets/icons/superheroes.png in the same style as the other icons:
# a white rounded square with a transparent lightning bolt cut out. Pure Python.
import struct
import zlib

SIZE = 252
SS = 4  # supersample factor
W = SIZE * SS


def rounded_square(x, y):
    pad = 6 * SS
    radius = 52 * SS
    x0, y0 = pad, pad
    x1, y1 = W - pad, W - pad
    cx = min(max(x, x0 + radius), x1 - radius)
    cy = min(max(y, y0 + radius), y1 - radius)
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 and x0 <= x <= x1 and y0 <= y <= y1


def inside_polygon(x, y, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
            inside = not inside
        j = i
    return inside


# Lightning bolt, in fractions of the icon width.
bolt = [
    (0.56, 0.14),
    (0.26, 0.56),
    (0.47, 0.56),
    (0.40, 0.86),
    (0.74, 0.42),
    (0.52, 0.42),
]
bolt = [(px * W, py * W) for px, py in bolt]

mask = []
for y in range(W):
    row = bytearray(W)
    for x in range(W):
        white = rounded_square(x, y)
        cut = white and inside_polygon(x, y, bolt)
        row[x] = 255 if (white and not cut) else 0
    mask.append(row)

raw = bytearray()
for y in range(SIZE):
    raw.append(0)  # filter type 0
    for x in range(SIZE):
        total = 0
        for dy in range(SS):
            src = mask[y * SS + dy]
            base = x * SS
            for dx in range(SS):
                total += src[base + dx]
        raw += bytes((255, 255, 255, total // (SS * SS)))


def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)


ihdr = struct.pack('>IIBBBBB', SIZE, SIZE, 8, 6, 0, 0, 0)
png = b'\x89PNG\r\n\x1a\n'
png += chunk(b'IHDR', ihdr)
png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
png += chunk(b'IEND', b'')

with open('public/assets/icons/superheroes.png', 'wb') as f:
    f.write(png)
print('wrote public/assets/icons/superheroes.png')
