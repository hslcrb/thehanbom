"""Two school futsal goals. East, south and height in metres. See docs/goalposts.md."""
import math

# Locations are estimates for the movable goals. Keep the centre spacing,
# opening and depth in sync with the campus entry in football.js.
FRONTS = (-35., 7.)
CENTRE = 35.
SURFACE = .08
HALF_WIDTH = 1.56
CROSSBAR = 2.04
BASE_DEPTH = 1.25
TOP_DEPTH = .80


def build(rod):
    for front, sign in zip(FRONTS, (-1, 1)):
        def xyz(depth, across, height):
            return front + sign * depth, CENTRE + across, SURFACE + height

        def tube(start, end, radius=.016, paint='Ivory', sides=7):
            rod(paint, xyz(*start), xyz(*end), radius, sides)

        # White tube under the full-length blue protective sleeves. Only
        # draw the exposed ends of the tube so the materials cannot fight.
        w, h = HALF_WIDTH, CROSSBAR
        tube((0, -w-.032, h), (0, w+.032, h), .04, 'CourtLine', 16)
        tube((BASE_DEPTH, -w, .018), (BASE_DEPTH, w, .018))
        for edge in (-w, w):
            def side(d, z):
                return d, edge, z
            tube(side(0, -.003), side(0, 1.82), .060, 'GoalPad', 14)
            tube(side(0, 1.81), side(0, h), .04, 'CourtLine', 12)
            for z in (.025, 1.794):
                tube(side(0, z), side(0, z+.018), .062, 'Navy', 14)
            tube(side(0, 1.816), side(0, 1.832), .057, 'GoalPad', 12)
            # Bent side hoops run down the sloping back and return to the
            # padded leg along the grass. Short arcs soften both corners.
            outline = [(0, h-.016), (TOP_DEPTH-.086, h-.016),
                       (TOP_DEPTH-.037, h-.029), (TOP_DEPTH+.002, h-.067),
                       (TOP_DEPTH+.021, h-.113), (BASE_DEPTH-.008, .113),
                       (BASE_DEPTH-.011, .064), (BASE_DEPTH-.038, .027),
                       (BASE_DEPTH-.087, .018), (0, .018)]
            for a, b in zip(outline, outline[1:]):
                tube(side(*a), side(*b))
            tube(side(0, .17), side(.216, .018), .012, 'Zinc')
            tube(side(.065, .018), side(.15, .018), .021, 'Zinc')
            tube(side(BASE_DEPTH-.07, .018), side(BASE_DEPTH, .018))

        # An open front, square cord netting on the other four surfaces.
        # Interpolate over the whole span rather than building a separate
        # quadrilateral or a knot at every crossing.
        def string(fn, count):
            for j in range(count):
                tube(fn(j/count), fn((j+1)/count), .003, 'Ivory', 3)

        def rear(u, t):
            bow = math.sin(math.pi*u)
            depth = BASE_DEPTH+(TOP_DEPTH-BASE_DEPTH)*t+.085*bow*math.sin(math.pi*t)
            return depth, (2*u-1)*w, .018+t*(h-.034-.04*bow)

        def roof(u, v):
            drop = math.sin(math.pi*u)*(.04*v+.043*math.sin(math.pi*v))
            return TOP_DEPTH*v, (2*u-1)*w, h-.016-drop

        def flank(v, t):
            return v*(BASE_DEPTH+(TOP_DEPTH-BASE_DEPTH)*t), edge, .018+t*(h-.034)

        for i in range(1, 26):
            u = i/26
            string(lambda t: rear(u, t), 4)
            string(lambda v: roof(u, v), 3)
        for i in range(1, 18):
            t = i/17
            string(lambda u: rear(u, t), 5)
        for i in range(1, 7):
            v = i/7
            string(lambda u: roof(u, v), 5)
        for edge in (-w, w):
            for i in range(1, 17):
                t = i/17
                string(lambda v: flank(v, t), 1)
            for i in range(1, 9):
                v = i/9
                string(lambda t: flank(v, t), 1)
