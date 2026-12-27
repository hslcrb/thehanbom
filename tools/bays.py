"""Recover upper-storey height / bay width from two photos. See docs/bays.md."""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

# Upper left of each window group, floors 5 to 2, left to right.
FRONT = [
    [(58,98),(131,100),(205,101),(276,103),(347,105),(416,106),(484,107),(552,108),(620,109),(685,110),(751,112)],
    [(52,154),(126,155),(201,156),(273,157),(345,158),(416,159),(485,160),(554,161),(623,161),(690,161),(757,161)],
    [(45,209),(120,209),(196,210),(272,211),(345,212),(416,213),(487,213.5),(558,214),(627,214),(695,214),(763,213)],
    [(36,267),(114,268),(190,268),(268,268),(345,269),(417,269),(490,269),(562,269),(633,269),(702,269),(771,270)],
]
# Crop (0,100) to (620,360) from 800 x 600, then enlarge 2.5x for marking.
OBLIQUE = [
    [(199,65),(377,109),(533,146),(671,180),(795,211),(908,239),(1008,263),(1099,285),(1183,305),(1260,322),(1332,339),(1399,354),(1460,370)],
    [(187,197),(365,233),(524,261),(664,291),(792,314),(904,337),(1004,357),(1095,376),(1179,391),(1257,407),(1329,421),(1399,433),(1462,445)],
    [(176,327),(357,355),(518,378),(662,400),(789,419),(902,436),(1003,452),(1094,465),(1179,478),(1258,489),(1330,499),(1400,510),(1464,520)],
    [(164,467),(348,485),(510,501),(655,514),(786,528),(897,539),(1003,549),(1094,558),(1179,567),(1259,575),(1332,582),(1402,590),(1469,596)],
]


def span():
    # OSM way 763497387, front wall endpoints in WGS84 (longitude, latitude).
    west, east = np.radians([(126.9689660, 37.2593271), (126.9697885, 37.2594425)])
    lon, lat = east - west
    phi = (east[1] + west[1]) / 2
    e2 = 0.0066943799901413
    k = 1 - e2*np.sin(phi)**2
    return 6378137 * np.hypot(lon*np.cos(phi)/np.sqrt(k), lat*(1-e2)/k**1.5)


def fit(marks, center):
    rows, cols, _ = marks.shape
    y, x = np.indices((rows, cols))
    grid = np.column_stack((x.ravel(), y.ravel(), np.ones(x.size)))
    uv = marks.reshape(-1, 2) - center

    def residual(h):
        p = grid @ np.r_[h, 1].reshape(3, 3).T
        return (p[:, :2] / p[:, 2:] - uv).ravel()

    result = least_squares(residual, [70, 0, 0, 0, 55, 0, 0, 0])
    # Enforce perpendicular facade axes with a common focal length.
    a, b, _, d, e, _, g, k = result.x
    focal_sq = -(a*b + d*e) / (g*k)
    if not result.success or not np.isfinite(focal_sq) or focal_sq <= 0:
        raise ValueError("No physical focal length for this fit")
    ratio = np.sqrt((b*b + e*e + focal_sq*k*k) / (a*a + d*d + focal_sq*g*g))
    return ratio, np.sqrt(np.mean(result.fun**2))


if __name__ == "__main__":
    profile = json.loads((Path(__file__).resolve().parents[1] / "school-profile.json").read_text())
    bay = profile["bay"]
    print(f"OSM: {span():.2f} m, {span()/16:.2f} m per bay")
    print(f"Model: 16 × {bay:.2f} = {16*bay:.2f} m, height/bay = {profile['floor']/bay:.4f}")
    for name, marks, center in [
        ("Front", np.array(FRONT), (400, 225)),
        ("Oblique", np.array(OBLIQUE)/2.5 + (0, 100), (400, 300)),
    ]:
        ratio, rms = fit(marks, center)
        print(f"{name}: {marks.size//2} points, coordinate RMS {rms:.3f} px, "
              f"height/bay = {ratio:.4f}, storey = {ratio*bay:.3f} m")
        shifted = [fit(marks, np.add(center, (0, dy)))[0]*bay for dy in (-10, 10)]
        print(f"  Principal point up/down 10 px: {shifted[0]:.2f} / {shifted[1]:.2f} m")
