"""Hanbom east court. Coordinates: metres east, south, up. See docs/court.md."""
import math
import numpy as np

colors = {
    'SportBlue': '5683ab', 'SportKey': '536c8c', 'SportEdge': '293c66',
    'SportRust': '8d4a48', 'CourtLine': 'f5f4eb', 'GoalPad': '1e4488',
    'CourtGlass': 'c8e1ea', 'Rim': 'd95227', 'Cord': '134635',
    'Grating': '658681',
}


def finishes(texture):
    """Repeat across the deck and channel. No external image files."""
    rng = np.random.default_rng(1036)
    y, x = np.indices((192, 192))
    # Eight rows of interlocking modules per 2.48 m tile, with small drain slots.
    tint = rng.uniform(.86, .99, (8, 8))[y//24, x//24]
    tint[(x % 4 == 1) & (y % 4 == 1)] *= .69
    tint[(x % 24 == 0) | (y % 24 == 0)] *= .62
    tint[(x % 24 == 1) | (y % 24 == 1)] = 1
    sheet = texture('Perforated sport tiles', tint)
    result = {name: sheet for name in ('SportBlue', 'SportKey', 'SportEdge', 'SportRust')}
    # Run the slots across the channel with a continuous metal rim.
    rim = (x < 7) | (x > 184) | (y < 5) | (y > 186)
    drain = np.where(rim, .97, np.where((y % 12 < 7) & (x % 48 > 4), .28, .89))
    result['Grating'] = texture('Court drain slots', drain)
    return result


def court(box, rod, circle, V, F, M, UV, palette):
    import bpy
    clear = bpy.data.materials['CourtGlass']
    bsdf = clear.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Alpha'].default_value = .19
    bsdf.inputs['Roughness'].default_value = .165
    clear.diffuse_color = (*clear.diffuse_color[:3], .19)
    clear.surface_render_method = 'BLENDED'
    clear.use_backface_culling = False

    def slab(name, x, y, h, w, d, thickness, period):
        box(name, x, y, h, w, d, thickness)
        UV[-24:] = [(4*u/period, 4*v/period) for u, v in UV[-24:]]

    def paint(x, y, w, d, h=.128):
        box('CourtLine', x, y, h, w, d, .004)

    # The grey ramp surrounds a blue modular floor, with dark blue runoff,
    # a red border to the paint and white markings on the tiles.
    slab('Granite', 24, 34, .054, 15.86, 30.36, .03, 4)
    slab('SportEdge', 24, 34, .084, 15.6, 30, .018, 2.48)
    slab('SportBlue', 24, 34, .102, 14.72, 28, .006, 2.48)
    for x in (16.64, 31.36):
        paint(x, 34, .066, 28.06)
    for y in (20, 34, 48):
        paint(24, y, 14.72, .066)
    circle('CourtLine', 24, 34, .136, 1.77)
    for s in (-1, 1):
        baseline = 34+s*14
        rim_y = baseline-s*1.58
        key_y = baseline-s*2.9
        slab('SportRust', 24, key_y, .108, 4.9, 5.8, .005, 2.48)
        slab('SportKey', 24, key_y, .113, 4.16, 5.77, .005, 2.48)
        for side in (-1, 1):
            paint(24+side*2.45, key_y, .059, 5.79, .123)
            paint(24+side*6.60, baseline-s*1.395, .061, 2.79, .123)
            for dy in (1.78, 2.65, 3.59, 4.46):
                paint(24+side*2.57, baseline-s*dy, .2, .049, .123)
        paint(24, baseline-s*5.8, 4.9, .061)
        circle('CourtLine', 24, baseline-s*5.8, .135, 1.77)
        start = 0 if s == 1 else math.pi
        limit = math.acos(6.6/6.71)
        circle('CourtLine', 24, rim_y, .134, 6.68,
               start+limit, start+math.pi-limit, width=.06)

    # A second playing surface lies between the bleachers and the
    # portable north counterweight. Its key points toward the side fence.
    slab('Granite', 24, 14.86, .054, 15.86, 8.28, .03, 4)
    slab('SportEdge', 24, 14.95, .084, 15.6, 8.10, .018, 2.48)
    slab('SportBlue', 24, 14.95, .102, 14.72, 7.22, .006, 2.48)
    slab('SportRust', 28.46, 14.95, .108, 5.8, 4.9, .005, 2.48)
    slab('SportKey', 28.46, 14.95, .113, 5.77, 4.16, .005, 2.48)
    for side in (-1, 1):
        paint(24+side*7.36, 14.95, .066, 7.28)
        paint(24, 14.95+side*3.61, 14.72, .066)
        paint(28.46, 14.95+side*2.45, 5.8, .059)
        paint(27.58, 14.95+side*2.97, 7.56, .055)
        for dx in (1.78, 2.65, 3.59, 4.46):
            paint(31.36-dx, 14.95+side*2.57, .049, .20, .123)
    paint(25.56, 14.95, .061, 4.90)
    circle('CourtLine', 25.56, 14.95, .135, 1.77)
    limit = math.atan2(2.97, 5.98)
    circle('CourtLine', 29.78, 14.95, .134, math.hypot(5.98, 2.97),
           math.pi-limit, math.pi+limit, width=.06)
    # Raised bevel and a dark transverse joint between tile assemblies.
    for x in (16.14,31.86):
        box('Zinc', x, 29.95, .071, .11, 38.1, .022)
    box('Zinc', 24, 10.84, .071, 15.7, .10, .022)
    box('Zinc', 24, 49.06, .071, 15.7, .10, .022)
    box('SportEdge', 24, 19.04, .108, 15.6, .13, .007)

    def rim(x, y, z):
        # Round steel tube with a clear bore, not a solid cylinder.
        n = len(V)
        for i in range(28):
            angle = math.tau*i/28
            for j in range(6):
                cross = math.tau*j/6
                radius = .236+.011*math.cos(cross)
                V.append((x+radius*math.cos(angle), -y+radius*math.sin(angle),
                          z+.011*math.sin(cross)))
        for i in range(28):
            for j in range(6):
                a = n+i*6
                b = n+((i+1)%28)*6
                F.append((a+j, b+j, b+(j+1)%6, a+(j+1)%6))
                M.append(list(palette).index('Rim'))
                UV.extend([(0, 0)]*4)

        # Twelve knotted diamonds, narrowed below the rim.
        def thread(i, row):
            angle = (i+row*.5)*math.tau/12
            r = (.222, .158, .139, .143)[row]
            return x+r*math.cos(angle), y+r*math.sin(angle), z-row*.14
        for i in range(12):
            for row in range(3):
                for step in (-1, 0):
                    rod('CourtLine', thread(i, row), thread(i+step, row+1), .005, 3)

    def backboard(front, s):
        box('CourtGlass', 24, front, 3.013, 1.78, .018, 1.04)
        for side in (-1, 1):
            box('CourtLine', 24+side*.892, front, 2.99, .033, .056, 1.08)
            box('GoalPad', 24+side*.892, front-s*.013, 2.99, .047, .066, .32)
            box('CourtLine', 24+side*.294, front-s*.019, 3.167, .032, .012, .452)
        for z in (3.167, 3.599):
            box('CourtLine', 24, front-s*.019, z, .61, .012, .031)
        box('CourtLine', 24, front, 4.043, 1.81, .05, .039)
        box('GoalPad', 24, front, 2.978, 1.83, .062, .048)
        box('Rim', 24, front-s*.093, 3.102, .163, .185, .062)
        rim(24, front-s*.38, 3.157)

    for s in (-1, 1):
        # Both white counterweight carts sit just beyond the end lines. Each
        # curved arm is braced to the board at its two upper rear corners.
        front = 34+s*12.8
        base = 34+s*14.48
        box('Ivory', 24, base, .22, 1.19, 1.67, .30)
        for side in (-1, 1):
            for offset in (-.64, .64):
                x, y = 24+side*.53, base+offset
                rod('Dark', (x-.05, y, .181), (x+.05, y, .181), .076, 8)
                box('Zinc', x, y, .18, .13, .071, .12)
            box('Zinc', 24+side*.61, base, .245, .045, 1.72, .058)
        for x in (23.72, 24.28):
            rod('CourtLine', (x, base+s*.28, .46), (x, base-s*.36, 3.28), .082)
            rod('CourtLine', (x, base+s*.78, .46), (x, base-s*.14, 2.31), .044, 6)
            rod('CourtLine', (x, base-s*.36, 3.28), (x, front+s*.06, 3.28), .073)
            rod('Frame', (x, base-s*.34, 3.07), (x, front+s*.08, 3.22), .034, 6)
            rod('CourtLine', (x, base-s*.32, 3.24),
                (24+(x-24)*2.23, front+s*.064, 3.78), .026, 6)
        # Padded inclined nose. The north face was blue in the May 2023 view.
        pad = 'GoalPad' if s < 0 else 'Ivory'
        box(pad, 24, base-s*.72, .23, 1.13, .23, 1.71)
        for j in range(len(V)-4, len(V)):
            x, y, z = V[j]
            V[j] = (24+(x-24)*.59, y-s*.25, z)
        backboard(front,s)

    # Rotate the frame and net of the south basket round its backboard.
    # The practice basket is cantilevered, with no wheeled base.
    start = len(V)
    backboard(46.8, 1)
    for i in range(start, len(V)):
        a, b, h = V[i]
        V[i] = (30.16-(b+46.8), -14.95+(a-24), h)
    for side in (-1, 1):
        z = 14.95+side*.79
        for h in (3.02, 3.99):
            rod('Zinc', (30.19,z,h), (32.96,z,h), .035)
            if side < 0:
                rod('Zinc', (32.96,14.13,h), (32.96,15.77,h), .042)
        rod('Zinc', (30.19,z,3.02), (32.96,z,3.99), .027)
        rod('Green', (32.96,z,.054), (32.96,z,4.62), .059)
        rod('GoalPad', (32.96,z,.08), (32.96,z,1.83), .088)
        box('Zinc', 32.96,z,3.0, .14,.17,1.05)
    rod('Zinc', (30.2,14.16,3.26), (30.2,15.74,3.26), .036)
    rod('Zinc', (30.2,14.95,3.22), (32.96,14.95,3.99), .032)

    # Green posts, keeper rails and a laced diamond net on the east sideline.
    # All three targets share this fence, including the practice apron.
    x, top = 33, 4.62
    for h in (.113, top):
        rod('Green', (x, 10.9, h), (x, 52.5, h), .042, 8)
    for j, y in enumerate([10.9]+[16.5+4*i for i in range(10)]):
        rod('Green', (x, y, .054), (x, y, top+.045), .067, 10)
        box('Green', x, y, top+.04, .134, .134, .03)
        if 0 < j < 10:
            rod('GoalPad', (x, y, .083), (x, y, 1.72), .098, 10)
        if j in (0, 4, 9):
            rod('Green', (x, y+.43, .08), (x, y+.43, top), .048)
            for h in (1.58, 2.91, 4.26):
                box('Green', x, y+.215, h, .052, .414, .049)
    # Clip each complete strand analytically instead of drawing individual cells.
    for slope in (-1.18, 1.18):
        for k in range(-21, 230):
            origin = 10.9+k*.20
            a, b = sorted(((10.9-origin)*slope, (52.5-origin)*slope))
            low, high = max(.113, a), min(top, b)
            if high-low < .02:
                continue
            def point(z):
                return x+.004*slope, origin+z/slope, z
            rod('Cord', point(low), point(high), .0042, 3)

    # Paver path to the parking arcade and a narrow channel with alternating
    # green and grey grilles. Leave the south drain to the field module.
    slab('Slabs', 34.74, 34, .055, 2.49, 43, .038, 2.56)
    for i in range(43):
        y = 13+i
        slab('Grating' if i % 2 else 'Zinc', 33.63, y, .093, .255, .986, .009, .25)
        if i % 4 == 1:
            slab('Granite', 35.41, y, .093, .29, .176, .004, .34)
