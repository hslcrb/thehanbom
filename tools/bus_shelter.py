"""Two bus stops at Hanbom. Campus axes are east, south, up, in metres.

The black canopy by the gate sign is a separate bicycle rack. The bus
shelters are further west. Roof profile, seats and panel dimensions are
estimates. The two platform numbers come from OSM and Gyeonggi Bus.
"""
import bpy

PAVEMENT = .10


def lettering(text, x, b, z, width, height, mat, V, F, M, UV, palette, facing=1):
    """Raised lettering centred in an ink box, facing +b or -b."""
    font = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
    curve = bpy.data.curves.new('Sign lettering', 'FONT')
    curve.font = bpy.data.fonts.load(font, check_existing=True)
    curve.body = text
    curve.resolution_u = 2
    curve.extrude = .005
    obj = bpy.data.objects.new('Sign lettering', curve)
    bpy.context.collection.objects.link(obj)
    try:
        bpy.context.view_layer.update()
        mesh = obj.to_mesh()
        xx, yy = ([v.co[i] for v in mesh.vertices] for i in (0, 1))
        cx, cy = (max(xx)+min(xx))/2, (max(yy)+min(yy))/2
        size = min(width/(max(xx)-min(xx)), height/(max(yy)-min(yy)))
        start = len(V)
        for v in mesh.vertices:
            u, t, depth = v.co
            V.append((x+facing*(u-cx)*size, -b-facing*(depth+.005)*.2, z+(t-cy)*size))
        index = list(palette).index(mat)
        for poly in mesh.polygons:
            if poly.normal.z < -.99:  # The backing plate hides the reverse.
                continue
            F.append(tuple(start+j for j in poly.vertices))
            M.append(index)
            UV.extend([(0, 0)]*len(poly.vertices))
    finally:
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(curve)


def build(box, rod, arc, V, F, M, UV, palette):
    # Relative +v points into the road. Turn the complete assembly by 180°
    # for the eastbound platform, leaving the mapped stop signs unobstructed.
    for a, b, facing, code in ((29.9, 65.13, 1, '02085'), (20., 79.35, -1, '02084')):
        def point(u, v, h):
            return a+facing*u, b+facing*v, PAVEMENT+h

        def slab(mat, u, v, h, w, d, t):
            box(mat, *point(u, v, h), w, d, t)

        def rail(mat, start, end, radius):
            rod(mat, point(*start), point(*end), radius, 6)

        # Low bowed roof, rolled edges, ribs and sheltered light fittings.
        arc('Metal', a, b, PAVEMENT+2.49, 2.51, 6.88, .155, True)
        for u in (-3.25, 0, 3.25):
            arc('Zinc', a+facing*u, b, PAVEMENT+2.567, 2.53, .064, .155, True)
            for v in (-.79, .42):
                slab('Dark', u, v, 0, .10, .10, 2.61)
                slab('Foil', u, v, -PAVEMENT, .152, .164, PAVEMENT+.23)
                slab('Stainless', u, v, .225, .16, .172, .028)
            slab('Metal', u, 0, 2.399, .127, 2.42, .116)
            rail('Stainless', (u, -.79, 1.995), (u, -.23, 2.44), .038)
        for u in (-1.63, 1.63):
            slab('Dark', u, .44, 2.51, 1.54, .22, .14)
            slab('Ivory', u, .44, 2.476, 1.45, .178, .044)
        for v in (-1.22, 1.22):
            slab('Dark', 0, v, 2.245, 6.95, .089, .36)
            slab('Stainless', 0, v, 2.599, 6.97, .101, .022)

        # Street-facing panel. The small number matches the separate stop sign.
        slab('Foil', -1.34, 1.27, 2.265, .88, .029, .312)
        lettering('한봄고등학교', *point(.30, 1.266, 2.423), 1.82, .218, 'Ivory',
                  V, F, M, UV, palette, facing)
        lettering(code, *point(-1.34, 1.286, 2.422), .707, .143, 'White',
                  V, F, M, UV, palette, facing)

        # Single transparent sheets, with edge seals and safety stripes.
        # Use the double-sided, alpha-blended glass shared with the court.
        for u in (-2.438, -.812, .812, 2.438):
            start = len(V)
            for x, z in ((-.8, .146), (.8, .146), (.8, 2.35), (-.8, 2.35)):
                east, south, h = point(u+x, -.79, z)
                V.append((east, -south, h))
            F.append(tuple(range(start, start+4)))
            M.append(list(palette).index('CourtGlass'))
            UV.extend([(0, 0), (1, 0), (1, 1), (0, 1)])
            slab('Teal', u, -.79, 1.063, 1.603, .019, .056)
            slab('Mint', u, -.79, 1.138, 1.603, .014, .016)
        for u in (-1.625, 1.625):
            slab('Foil', u, -.79, .106, .033, .055, 2.3)
        for z in (.105, 2.347):
            slab('Metal', 0, -.79, z, 6.53, .068, .061)

        # Enclosed noticeboards. Abstract network diagram and row blocks
        # suggest printed notices without inventing a timetable.
        for u in (-2.55, 2.47):
            slab('Foil', u, -.73, .954, .952, .085, 1.218)
            slab('Frame', u, -.676, 1.002, .868, .032, 1.121)
            slab('Teal', u, -.65, 1.962, .85, .024, .151)
            for i in range(3):
                h = 1.148+i*.29
                slab(('Forest', 'Blue', 'Red')[i], u, -.65, h, .714, .021, .024)
                for k in range(5):
                    slab('Metal', u+(k-2)*.164, -.636, h-.013, .042, .012, .05)
                slab('Zinc', u-.079, -.65, h+.103, .562, .018, .026)

        # Seat centre is (30.2, 64.86) at the school and (19.7, 79.62)
        # across the street. Feet extend to the original ground plane.
        for u in (-2.21, .3, 2.81):
            slab('Dark', u, -.32, -PAVEMENT, .121, .335, .402+PAVEMENT)
            slab('Metal', u, -.27, .372, .144, .508, .061)
            rail('Stainless', (u, -.445, .365), (u, -.647, .874), .036)
        for i in range(5):
            slab('Slat', .3, -.466+i*.098, .428, 5.45, .088, .056)
        for i in range(3):
            slab('Slat', .3, -.529-i*.036, .591+i*.108, 5.45, .054, .095)
