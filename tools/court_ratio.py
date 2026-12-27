"""Two estimates from the 4,592 x 1,187 Hanbom prospectus photograph.

Run with NumPy and SciPy. No network, Blender, game meshes or photo required.
See docs/court-ratio.md for the landmarks, units and assumptions.
"""
import argparse

import numpy as np
from scipy.optimize import least_squares

# Coordinates in a 1,800 px wide enlargement of the 1,250 x 281 crop
# beginning at (2291,900). Order NW, NE, SE, SW. The two southern points
# on the main court are on its centre line, not on the hidden south baseline.
HALF = [[576, 242], [998, 160], [1440, 278], [1020, 377]]
WHITE = [[88, 94], [491, 27], [891, 130], [471, 211]]
EDGE = [[52, 94], [493, 16], [936, 134], [471, 222]]

# The following picks were made separately in the original resolution,
# relative to (2110,687). These are not constraints on a game camera.
CROP = np.array([2110, 687])
DECK = [[213, 277], [523, 224], [825, 305], [510, 366]]
MAIN = [[584, 381], [875, 324], [1183, 406], [885, 475]]
FENCE = [[616, 242], [748, 278], [893, 317], [1047, 358], [1214, 404], [1393, 453]]

# South elevation openings. West-to-east bay and storey start at zero.
# Offset u, upper left u/v, upper right u/v, lower left and right v.
# Both wall crops begin at v=100. Left/right u repeated down each jamb.
OPENINGS = [
    (0, 4, 120, 86, 246, 259, 236, 326, 314),
    (0, 1, 120, 102, 727, 273, 706, 802, 782),
    (0, 3, 120, 91, 407, 264, 394, 479, 466),
    (3, 4, 120, 665, 211, 813, 201, 284, 274),
    (3, 1, 120, 676, 657, 820, 638, 727, 708),
    (5, 4, 120, 1007, 190, 1142, 181, 262, 249),
    (5, 1, 120, 1015, 618, 1150, 601, 687, 667),
    (7, 4, 1370, 69, 170, 195, 162, 239, 229),
    (7, 1, 1370, 75, 579, 203, 565, 643, 628),
    (10, 4, 1370, 494, 144, 604, 137, 208, 199),
    (10, 1, 1370, 499, 531, 608, 517, 592, 576),
    (13, 4, 1370, 870, 123, 968, 116, 183, 175),
    (13, 1, 1370, 872, 486, 975, 473, 544, 530),
    (15, 4, 1370, 1098, 106, 1190, 100, 165, 158),
    (15, 1, 1370, 1103, 460, 1195, 448, 516, 504),
    (11, 3, 1370, 623, 261, 729, 254, 322, 311),
    (14, 2, 1370, 989, 352, 1085, 341, 410, 399),
]

# Approximately parallel roof, fence and court edges pointing south.
# Endpoint coordinates in the full photograph. No length is specified.
SOUTH = np.array([
    [2560, 398, 3126, 480], [2732, 315, 3306, 377],
    [2726, 754, 3589, 947], [2728, 928, 3503, 1141],
    [2323, 964, 2619, 1052], [2634, 911, 2936, 992],
    [2693, 1068, 2995, 1162], [2986, 1011, 3489, 1145],
])


def project(matrix, points):
    points = np.asarray(points)
    uvw = np.c_[points, np.ones(len(points))] @ matrix.T
    return uvw[:, :2] / uvw[:, 2:]


def unit_square():
    # Width and half-length each get their own unit. Assuming a regulation
    # aspect ratio here would bake the very quantity under study into the fit.
    rows = []
    square = np.array([[0, 0], [1, 0], [1, 1], [0, 1]])
    for (x, y), (u, v) in zip(HALF, square):
        rows.extend([[x,y,1,0,0,0,-u*x,-u*y], [0,0,0,x,y,1,-v*x,-v*y]])
    coeffs = np.linalg.solve(rows, square.ravel())
    matrix = np.r_[coeffs, 1].reshape(3, 3)
    np.testing.assert_allclose(project(matrix, HALF), square, atol=1e-8)
    return matrix


def solve(residual, initial, **kwargs):
    result = least_squares(residual, initial, **kwargs)
    if not result.success:
        raise RuntimeError(result.message)
    return result.x


def wall():
    # Frozen photographic assumptions. Rebuilding the school must not
    # silently change the independent ruler used to compare two designs.
    metres, pixels = [], []
    for bay, level, offset, left, top_l, right, top_r, bot_l, bot_r in OPENINGS:
        centre, floor = (bay - 7.5) * 4.63, 1.8 + level * 3.64
        for side, x, top, bottom in ((-1,left,top_l,bot_l), (1,right,top_r,bot_r)):
            u = centre + side * 1.95
            metres.extend([(u, floor + 2.73), (u, floor + .95)])
            pixels.extend([(x + offset, top + 100), (x + offset, bottom + 100)])

    def residual(h):
        return (project(np.r_[h, 1].reshape(3, 3), metres) - pixels).ravel()

    h = solve(residual, [30,-.5,1580,-4,-35,960,0,0], loss='soft_l1', f_scale=3)
    errors = np.linalg.norm(residual(h).reshape(-1, 2), axis=1)
    print('Wall, corner error median/max (px)', np.round([np.median(errors), errors.max()], 2))
    return np.r_[h, 1].reshape(3, 3)


def ground_matrix(facade, lines, height):
    east, up, origin = facade.T
    x, y, u, v = lines.T

    def slope(point):
        return 1000 * ((v-y)/(u-x) - (point[1]-y)/(point[0]-x))

    vanishing = solve(slope, [-2000, -300], loss='soft_l1', f_scale=2)
    south = np.r_[vanishing, 1]

    def directions(params):
        # Equivalent to K^-1 up to a common scale for square pixels.
        cx, cy, f = params
        ray = np.array([[1,0,-cx], [0,1,-cy], [0,0,f]]) @ np.column_stack((east, south, up))
        lengths = np.linalg.norm(ray, axis=0)
        unit = ray / lengths
        # The three directions should be perpendicular. One metre along
        # either already calibrated facade axis should have the same scale.
        return lengths, np.r_[(unit.T @ unit)[np.triu_indices(3, 1)], lengths[0]/lengths[2]-1]

    camera = solve(lambda p: directions(p)[1], [2250,650,4000])
    scale, _ = directions(camera)
    depth = -south * scale[0] / scale[1]
    # Wall front is 31 cm south of the campus datum. Intersect rays with
    # a constant-elevation plane, without assuming a fence pitch or hoop size.
    return np.column_stack((east, depth, origin - .31*depth + height*up))


def spans(p):
    return np.array([p[1,0]-p[0,0], p[2,0]-p[3,0], p[3,1]-p[0,1], p[2,1]-p[1,1]])


def run(height, comparison):
    unit = unit_square()
    for label, picks in [('White', WHITE), ('Dark edge', EDGE)]:
        print(label, 'relative width N/S and length W/E', spans(project(unit, picks)).round(3))

    facade = wall()
    matrix = ground_matrix(facade, SOUTH, height)
    inverse = np.linalg.inv(matrix)
    practice = project(inverse, CROP + DECK)
    main = project(inverse, CROP + MAIN)
    posts = project(inverse, CROP + FENCE)
    for label, pts in [('Practice', practice), ('Main north half', main), ('Fence feet', posts)]:
        print(label, 'east/south (m)', pts.round(2).tolist())
    print('Practice width/depth (m)', spans(practice).reshape(2, 2).mean(axis=1).round(2))
    print('Fence mean x and mean pitch (m)', np.round([posts[:,0].mean(), np.diff(posts[:,1]).mean()], 2))
    north = main[:2,1].mean()
    middle = main[2:,1].mean()
    east = main[1:3,0].mean()
    south = 2*middle - north
    print('Main markings width and inferred full length (m)',
          np.round([spans(main)[:2].mean(), south-north], 2))
    print('Main east and extrapolated south (m)', np.round([east, south], 2))
    # Sensitivity to which lines determine the far-off vanishing point.
    for label, lines in [('Roof and fence only', SOUTH[:4]), ('Court only', SOUTH[4:])]:
        check = project(np.linalg.inv(ground_matrix(facade, lines, height)), CROP + MAIN)
        print(label, 'east and inferred south (m)',
              np.round([check[1:3,0].mean(), 2*check[2:,1].mean()-check[:2,1].mean()], 2))
    if comparison is not None:
        x, y, width, length = comparison
        print('Candidate minus photo, east/south (m)',
              np.round([x+width/2-east, y+length/2-south], 2))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--height', type=float, default=0., help='Plane above field datum in metres')
    cli.add_argument('--compare', type=float, nargs=4, metavar=('EAST', 'SOUTH', 'WIDTH', 'LENGTH'),
                     help='Optional main court centre and extents in metres')
    args = cli.parse_args()
    run(args.height, args.compare)
