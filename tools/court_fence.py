"""Hanbom east fence, 27 May 2023. See docs/fence-fit.md.

Rows for fit_court.calibrate are east, south, up (m), u and v (px).
Keep picks in the source's 4000 × 2252 pixels. In particular, the foot
of a vertical post need not have the same image x as its cap.
"""
from school_profile import clock_height
from court_layout import layout


def _mark(x, south, height, u, v):
    return [x, south, height, round(u * 1200 / 4000, 2), round(v * 676 / 2252, 2)]


# The cropped foreground post at 52.5 is not a control point. Skip the
# shorter outboard braces, including the one partly covering post six.
fence = []
for south, (cap, foot) in zip(reversed(layout.posts[1:-1]), [
    ((1935, 318), (1926, 1872)),
    ((2360, 674), (2356, 1687)),
    ((2552, 847), (2560, 1605)),
    ((2669, 954), (2686, 1553)),
    ((2754, 1022), (2765, 1521)),
    ((2816, 1072), (2830, 1503)),
    ((2857, 1108), (2866, 1485)),
], strict=True):
    fence.extend([_mark(layout.fenceX, south, 5, *cap), _mark(layout.fenceX, south, .054, *foot)])

# The net and the backboard are offset from the centre of each hoop.
# The corner is the outside pair of white lines, beyond the shorter stripe.
fence_checks = [
    _mark(layout.x, layout.z - layout.rimOffset, 3.157, 2121, 1206),
    _mark(0, .72, clock_height, 1604, 858),
    _mark(layout.x, layout.z + layout.rimOffset, 3.157, 912, 1029),
    _mark(layout.x + layout.side, layout.z + layout.baseline, .13, 1703, 1863),
]

fence_initial = [34.4, 55.3, 1.63, .4, .085, 44]
fence_bounds = ([32.6, 52.85, 1.45, 0, -1, 39], [34.7, 55.5, 2, .8, 1, 63])


def _diagnose():
    """Withhold one whole pole at a time and check sensitivity to roll."""
    import numpy as np
    from scipy.optimize import least_squares
    from fit_aerial import project

    rows = np.array(fence)

    def residual(camera, marks):
        offsets = (project(camera[:6], marks) - [320, 213.5]) * (676 / 427)
        if len(camera) == 7:
            # Positive roll here rotates image points clockwise.
            c, s = np.cos(camera[6]), np.sin(camera[6])
            offsets = offsets @ [[c, s], [-s, c]]
        return offsets + [600, 338] - marks[:, 3:]

    def solve(marks, roll=False):
        lower, upper = fence_bounds
        sol = least_squares(
            lambda camera: residual(camera, marks).ravel(),
            fence_initial + ([0] if roll else []),
            bounds=(lower + ([-.3] if roll else []), upper + ([.3] if roll else [])),
            loss='soft_l1', f_scale=5,
        )
        if not sol.success:
            raise RuntimeError(sol.message)
        return sol.x

    errors, fields = [], []
    for offset in range(0, len(rows), 2):
        held = slice(offset, offset + 2)
        camera = solve(np.delete(rows, held, axis=0))
        fields.append(camera[5])
        errors.extend(np.linalg.norm(residual(camera, rows[held]), axis=1))
    print('Held-out endpoints (median, max px):', np.median(errors), max(errors))
    print('Range of vertical fields of view (deg):', min(fields), max(fields))
    # Same source-image picks, reprojected with the former pose and geometry.
    # See the fence-camera.json snapshot before the new court (1c9a41d).
    old_camera = [36.1667176, 54.3622893, 1.5318907, .4671358, .0999323, 53.1075591]
    old = np.array(fence_checks)
    old[:, :3] = [[24, 21.58, 3.157], [0, .72, 12.8], [24, 46.42, 3.157],
                  [31.36, 48, .13]]
    print('Former court on the same marks (px):',
          np.linalg.norm(residual(old_camera, old), axis=1).round(2))
    tilted = solve(rows, roll=True)
    print('Optional clockwise image roll (deg):', np.degrees(tilted[6]))
    print('Comparison errors with roll (px):',
          np.linalg.norm(residual(tilted, np.array(fence_checks)), axis=1).round(2))

    # Sample the path outside the net. Pairs are relative to the original
    # photo crop beginning at (2120, 1260), in source pixels.
    grates = [(150,661), (302,569), (410,505), (502,448), (566,409), (613,378),
              (667,349), (706,325), (741,301), (772,280), (807,263), (838,233)]
    paving = [(120,749), (300,615), (420,530), (550,460), (632,389), (760,300), (854,231)]
    rail = [(1717,879), (1564,701), (1460,604), (1389,501), (1339,455),
            (1305,416), (1272,365), (1230,320), (1195,281), (1153,246)]
    camera = solve(rows)

    def east_on_path(pixels):
        # Intersect rays with the common walking surface at height .093 m.
        x, _, h, yaw, pitch, vfov = camera
        uv = (np.asarray(pixels) + [2120, 1260]) * [1200/4000, 676/2252]
        u, v = (uv - [600, 338]).T * np.tan(np.radians(vfov/2)) / 338
        dx = u*np.cos(yaw) - (np.cos(pitch) + v*np.sin(pitch))*np.sin(yaw)
        dy = np.sin(pitch) - v*np.cos(pitch)
        return np.median(x + dx*(.093 - h)/dy)

    positions = [east_on_path(points) for points in (grates, paving, rail)]
    print('Grate, paving edge and railing, east coordinates (m):', np.round(positions, 2))
    print('Approximate path width (m):', round(positions[2] - positions[1], 2))


if __name__ == '__main__':
    _diagnose()
