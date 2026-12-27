"""Outward-facing joinery for the main school's 16 x 5 south bays."""
from math import cos, pi, sin
from school_profile import bay, elevation, profile


def build(V, F, M, UV, palette):
    """Append after the primary elevation transform. Do not replace any panes."""
    slots = {name: i for i, name in enumerate(palette)}
    # Match campus.py's five-unit bay and depth towards the playing field.
    def vertex(u, depth, z):
        V.append((centre + u * bay / 5, -depth, base + z))
        return len(V) - 1

    def face(mat, *corners):
        F.append(corners)
        M.append(slots[mat])
        UV.extend([(0., 0.)] * len(corners))

    def horizontal(left, right, start, sections, cap=None):
        # Folded sheet profile. Sweep the lower edge up, then back towards
        # the glass. Fold projecting ends back into the wall.
        a, b = vertex(left, *start), vertex(right, *start)
        if cap:
            west, east = vertex(left, *cap), vertex(right, *cap)
        for mat, depth, h in sections:
            c, d = vertex(left, depth, h), vertex(right, depth, h)
            face(mat, a, b, d, c)
            if cap:
                face('Satin', west, a, c)
                face('Satin', east, d, b)
            a, b = c, d

    def upright(bottom, top, start, sections):
        a, b = vertex(*start, bottom), vertex(*start, top)
        for mat, x, depth in sections:
            c, d = vertex(x, depth, bottom), vertex(x, depth, top)
            face(mat, a, c, d, b)
            a, b = c, d

    def meeting(x, depth, low, high):
        # Two narrow leaves with an offset bead and a recessed shadow line.
        upright(low, high, (x-.031, depth-.006), [
            ('Metal', x-.025, depth+.008),
            ('Frame', x-.018, depth+.015),
            ('Frame', x-.005, depth+.015),
            ('Satin', x-.003, depth+.006),
            ('Recess', x+.005, depth+.006),
            ('Stainless', x+.009, depth+.022),
            ('Frame', x+.025, depth+.022),
            ('Satin', x+.031, depth-.006)])

    def outlet(x, z, depth):
        # Beaded circular rim and a small curved rain hood over the dark throat.
        # The photos resolve the silhouette, not the interior mechanism.
        def ring(radius, offset, count):
            return [vertex(x + radius*cos(i*pi/6)*5/bay, depth+offset,
                           z + radius*sin(i*pi/6)) for i in range(count)]

        outer, bevel, inner = ring(.095, 0, 12), ring(.090, .014, 12), ring(.076, .017, 12)
        throat = vertex(x, depth+.017, z)
        for i in range(12):
            j = (i+1) % 12
            face('Metal', outer[i], outer[j], bevel[j], bevel[i])
            face('Stainless', bevel[i], bevel[j], inner[j], inner[i])
            face('Recess', inner[i], inner[j], throat)
        lip = ring(.078, .067, 7)
        tip = vertex(x, depth+.095, z+.009)
        for i in range(6):
            face('Satin', bevel[i], bevel[i+1], lip[i+1], lip[i])
            face('Stainless', lip[i], lip[i+1], tip)
        face('Metal', lip[0], tip, lip[-1])

    def ventilator():
        # In the admissions photograph, a narrow infill is visible on the
        # right of every second group on floors two to four, not on floor one.
        left, right = 1.74, 2.044
        if floor in (1, 2, 3) and index % 2:
            upright(1, 2.32, (left-.014, .12), [
                ('Metal', left, .164), ('Frame', left+.024, .164),
                ('Satin', left+.031, .146), ('Satin', right, .146)])
            for h in (1.204, 2.068):
                outlet(1.907, h, .146)
            upright(2.412, 2.66, (left-.014, .12), [
                ('Satin', left, .164), ('Frame', left+.028, .164),
                ('Metal', left+.036, .12)])
        if floor == 4 and index in (0, 1, 10):
            if index == 10:
                # Upper light at the left edge of the opaque centre panel.
                upright(2.418, 2.653, (-.414, .215), [
                    ('Metal', -.402, .244), ('Satin', .402, .244),
                    ('Metal', .414, .215)])
                outlet(-.222, 2.534, .244)
            else:
                upright(2.412, 2.66, (left-.014, .12), [
                    ('Metal', left, .164), ('Frame', left+.024, .164),
                    ('Satin', left+.031, .146), ('Satin', right, .146)])
                outlet(1.907, 2.534, .146)

    for floor in range(5):
        # Each opening lies entirely in the unscaled part of one storey.
        base = elevation(floor * profile['floor'] + 1) - 1
        for index in range(16):
            centre = (index - 7.5) * bay
            # An inclined sill cover, folded drip edge, and recessed track.
            horizontal(-2.104, 2.104, (.323, .912), [
                ('Metal', .402, .912), ('Satin', .406, .919),
                ('Stainless', .406, .946), ('Frame', .396, .968),
                ('Satin', .396, .992), ('Frame', .383, .996),
                ('Satin', .224, .999), ('Metal', .197, .991),
                ('Frame', .177, .999), ('Satin', .116, .995)], (.352, .941))
            # Dark underside and leading edge of the head trim.
            horizontal(-2.087, 2.087, (.116, 2.651), [
                ('Recess', .306, 2.651), ('Metal', .321, 2.651),
                ('Satin', .334, 2.661), ('Stainless', .334, 2.684),
                ('Satin', .322, 2.697)], (.291, 2.674))
            # Stop against the existing upper-storey infill, below the strips.
            gap = .419 if floor == 4 else .0475
            for a, b in ((-2.043, -gap), (gap, 2.043)):
                horizontal(a, b, (.116, 2.321), [
                    ('Metal', .187, 2.321), ('Satin', .196, 2.329),
                    ('Frame', .196, 2.345), ('Recess', .185, 2.349),
                    ('Satin', .185, 2.357), ('Frame', .204, 2.366),
                    ('Frame', .204, 2.407), ('Stainless', .193, 2.417),
                    ('Satin', .177, 2.417)])
            # Preserve the fifth floor's wider blank middle panel.
            for side in (-1, 1):
                x = side * (1.248 if floor == 4 else 1.04) + .008
                meeting(x, .176, 1, 2.321)
                meeting(x, .176, 2.419, 2.651)
            if floor != 4:
                meeting(0, .209, 1, 2.651)
            upright(1, 2.651, (-2.098, .171), [
                ('Satin', -2.081, .21), ('Frame', -2.058, .21),
                ('Metal', -2.043, .175)])
            upright(1, 2.651, (2.045, .208), [
                ('Metal', 2.054, .228), ('Frame', 2.08, .228),
                ('Satin', 2.092, .21)])
            ventilator()
