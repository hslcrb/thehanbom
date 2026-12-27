"""Field-side shade, in campus metres. Shared by Blender and the camera fit.

The three ribs have different rises. The front and middle trusses splay out
from common concrete pads. The back edge of the membrane has a lower bow.
See docs/shade.md for the reference images and scale assumptions.
"""
from math import sin, cos

foot = .105
r = 6.03
deck = 4.79, 49.14, 54.55, .56  # half-width, front, rear, walking surface
# north-to-south positions of the foot and crown, height, half-width at base
arches = ((49.12,48.15,5.75,r),
          (49.12,51.98,4.58,r-.23),
          (54.19,55.08,2.95,r+.08))


def rib(k, angle, inner=False):
    base, crown, rise, radius = arches[k]
    u=cos(angle)
    height = rise - (.61 if inner else 0)
    x=(radius-(.279 if inner else 0))*sin(angle)
    return (x,base+(crown-base)*u,foot+(height-foot)*u)
