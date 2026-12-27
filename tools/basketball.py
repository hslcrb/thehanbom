"""Hanbom east court. Coordinates: metres east, south, up. See docs/court.md."""
import math
import numpy as np
import hoop_details
from court_layout import layout as c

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

    # In the school prospectus, the end lines sit well inside the slab.
    # The second key points east. Its length nearly matches half the main
    # court, leaving a continuous blue strip at the portable cart.
    x, z, side = c.x, c.z, c.side
    span, mid = c.bottom-c.top, (c.bottom+c.top)/2
    slab('Granite', x, mid, .054, c.edge*2+.26, span+.36, .03, 4)
    slab('SportEdge', x, mid, .084, c.edge*2, span, .018, 2.48)
    slab('SportBlue', x, (c.joint+c.bottom)/2, .102, c.edge*2-.018, c.bottom-c.joint, .006, 2.48)
    for sign in (-1, 1):
        paint(x+sign*side, z, .062, c.baseline*2+.06)
    for y in (z-c.baseline, z, z+c.baseline):
        paint(x, y, 2*side, .062)
    circle('CourtLine', x, z, .136, 1.77)
    limit = math.acos(c.corner/c.arc)
    for s in (-1, 1):
        baseline = z+s*c.baseline
        rim_y = z+s*c.rimOffset
        throw = rim_y-s*4.22
        depth = abs(throw-baseline)
        key_y = (throw+baseline)/2
        run = c.baseline-c.rimOffset+c.arc*math.sin(limit)
        for sign in (-1, 1):
            slab('SportEdge', x+sign*(side+c.corner)/2, baseline-s*run/2,
                 .109, side-c.corner, run, .002, 2.48)
        slab('SportRust', x, key_y, .114, 4.9, depth, .002, 2.48)
        slab('SportKey', x, key_y, .116, 4.16, depth-.03, .002, 2.48)
        for sign in (-1, 1):
            paint(x+sign*2.45, key_y, .059, depth, .123)
            paint(x+sign*c.corner, baseline-s*run/2, .061, run, .123)
            for dy in (1.78, 2.65, 3.59, 4.46):
                paint(x+sign*2.57, baseline-s*dy, .2, .049, .123)
        paint(x, throw, 4.9, .061)
        circle('CourtLine', x, throw, .135, 1.77)
        start = 0 if s == 1 else math.pi
        circle('CourtLine', x, rim_y, .134, c.arc-.03,
               start+limit, start+math.pi-limit, width=.06)
        circle('CourtLine', x, rim_y, .134, 1.23, start, start+math.pi, width=.045)

    y, line = c.practiceZ, x+side
    key = line-2.9
    slab('SportBlue', x, y, .102, 2*side, 2*c.practiceEnd, .006, 2.48)
    slab('SportRust', key, y, .114, 5.8, 4.9, .002, 2.48)
    slab('SportKey', key, y, .116, 5.77, 4.16, .002, 2.48)
    run = line-c.practiceX+math.sqrt(c.arc**2-c.practiceCorner**2)
    for sign in (-1, 1):
        paint(x+sign*side, y, .066, 2*c.practiceEnd+.06)
        paint(x, y+sign*c.practiceEnd, 2*side, .066)
        paint(key, y+sign*2.45, 5.8, .059)
        paint(line-run/2, y+sign*c.practiceCorner, run, .055)
        for dx in (1.78, 2.65, 3.59, 4.46):
            paint(line-dx, y+sign*2.57, .049, .20, .123)
    paint(line-5.8, y, .061, 4.90)
    circle('CourtLine', line-5.8, y, .135, 1.77)
    limit = math.asin(c.practiceCorner/c.arc)
    circle('CourtLine', c.practiceX, y, .134, c.arc-.03,
           math.pi-limit, math.pi+limit, width=.06)
    circle('CourtLine', c.practiceX, y, .134, 1.23, math.pi/2, 3*math.pi/2, width=.045)
    for sign in (-1, 1):
        box('Zinc', x+sign*(c.edge+.06), mid, .071, .11, span, .022)
    for y in (c.top-.06,c.bottom+.06):
        box('Zinc', x, y, .071, 2*c.edge+.10, .10, .022)

    # Fluted inspection cover north of the near corner. The casting
    # pattern is approximate. No text is legible in the source images.
    mx, my = 30.15, 10.48
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.325, depth=.026,
        location=(mx,-my,.069))
    cover = bpy.context.object
    cover.name = 'North apron inspection cover'
    cover.data.materials.append(bpy.data.materials['Metal'])
    for r in (.08,.115,.245,.307):
        circle('Frame', mx, my, .086, r, width=.009)
    for i in range(24):
        a = math.tau*i/24
        def rib(r, angle):
            return (mx+r*math.cos(angle),my+r*math.sin(angle),.087)
        rod('Zinc', rib(.14,a), rib(.223,a+.085), .008, 5)
    for i in range(23):
        slab('Grating', 9.7+i, 9.91, .079, .992, .228, .008, .25)

    # White lettering on the west apron. Bake the outlines into triangles
    # before export so neither the GLB nor the .blend needs an installed font.
    data = bpy.data.curves.new('Apron letters', 'FONT')
    data.body = 'HANBOM HIGH SCHOOL'
    data.align_x = data.align_y = 'CENTER'
    data.resolution_u = 4
    data.offset = .011
    letters = bpy.data.objects.new('West sideline', data)
    bpy.context.collection.objects.link(letters)
    bpy.context.view_layer.update()
    letters.location = (x-side+.98, -c.practiceZ, .123)
    letters.scale = (8.64/letters.dimensions.x, .57/letters.dimensions.y, 1)
    letters.rotation_euler.z = -math.pi/2
    letters.data.materials.append(bpy.data.materials['CourtLine'])
    bpy.context.view_layer.objects.active = letters
    letters.select_set(True)
    bpy.ops.object.convert(target='MESH')
    letters.select_set(False)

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
        box('CourtGlass', c.x, front, 3.013, 1.78, .018, 1.04)
        for side in (-1, 1):
            box('CourtLine', c.x+side*.892, front, 2.99, .033, .056, 1.08)
            box('GoalPad', c.x+side*.892, front-s*.013, 2.99, .047, .066, .32)
        # A single 1.2 mm screen-printed frame on the court face of
        # the glass. Four overlapping bars made the corners go black.
        n = len(V)
        for depth in (.0104,.0092):
            for inset in (0,.031):
                wide = .305-inset
                for a, h in ((-wide,3.167+inset),(-wide,3.63-inset),
                             (wide,3.63-inset),(wide,3.167+inset)):
                    V.append((c.x+a,-front+s*depth,h))
        for i in range(4):
            j = (i+1)%4
            for quad in ((i,j,j+4,i+4), (j+8,i+8,i+12,j+12),
                         (j,i,i+8,j+8), (i+4,j+4,j+12,i+12)):
                F.append(tuple(n+k for k in (quad if s>0 else quad[::-1])))
                M.append(list(palette).index('CourtLine'))
                UV.extend([(0,0)]*4)
        box('CourtLine', c.x, front, 4.043, 1.81, .05, .039)
        box('GoalPad', c.x, front, 2.978, 1.83, .062, .048)
        box('Rim', c.x, front-s*.093, 3.102, .163, .185, .062)
        rim(c.x, front-s*.38, 3.157)

    for s in (-1, 1):
        # Both white counterweight carts sit just beyond the end lines. Each
        # curved arm is braced to the board at its two upper rear corners.
        front = c.z+s*(c.rimOffset+.38)
        base = c.z+s*c.cartOffset
        hoop_details.build(s, base, front, x=c.x)
        backboard(front,s)

    # Rotate the frame and net of the south basket round its backboard.
    # The practice basket is cantilevered, with no wheeled base.
    start = len(V)
    backboard(0, 1)
    for i in range(start, len(V)):
        a, b, h = V[i]
        V[i] = (c.practiceX+.38-b, -c.practiceZ+(a-c.x), h)
    x, y, rack = c.fenceX, c.practiceZ, c.practiceX+.41
    for sign in (-1, 1):
        z = y+sign*.79
        for h in (3.02, 3.99):
            rod('Zinc', (rack,z,h), (x,z,h), .035)
            if sign < 0:
                rod('Zinc', (x,y-.82,h), (x,y+.82,h), .042)
        rod('Zinc', (rack,z,3.02), (x,z,3.99), .027)
        rod('Green', (x,z,.054), (x,z,4.85), .059)
        rod('GoalPad', (x,z,.08), (x,z,1.83), .088)
        box('Zinc', x,z,3.0, .14,.17,1.05)
    rod('Zinc', (rack,y-.79,3.26), (rack,y+.79,3.26), .036)
    rod('Zinc', (rack,y,3.22), (x,y,3.99), .032)

    # Alternate posts carry shorter braces on the path side of the mesh.
    top = 4.85
    first, last = c.posts[0], c.posts[-1]
    for h in (.113, top):
        rod('Green', (x, first, h), (x, last, h), .042, 8)
    for j, y in enumerate(c.posts):
        rod('Green', (x, y, .054), (x, y, 4.97), .067, 10)
        box('Green', x, y, 4.97, .134, .134, .03)
        if y < last:
            rod('GoalPad', (x, y, .083), (x, y, 1.85), .098, 10)
        if j % 2 == 0:
            rod('Green', (x+.50, y, .08), (x+.50, y, 4.4), .048)
            for h in (1.97, 3.11, 4.25):
                box('Green', x+.25, y, h, .50, .052, .049)
    for slope in (-1.18, 1.18):
        for k in range(-29, 271):
            origin = first+k*.151
            a, b = sorted(((first-origin)*slope, (last-origin)*slope))
            low, high = max(.113, a), min(top, b)
            if high-low < .02:
                continue
            def point(z):
                return x+.004*slope, origin+z/slope, z
            rod('Cord', point(low), point(high), .0042, 3)

    slab('Slabs', 34.25, 34, .055, 3.49, 43, .038, 2.56)
    for i in range(43):
        y = 13+i
        slab('Grating' if i % 2 else 'Zinc', 32.36, y, .093, .29, .986, .009, .25)
        if i % 4 == 1:
            slab('Granite', 35.41, y, .093, .29, .176, .004, .34)
