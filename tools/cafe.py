"""Cafe building across the lane east of the shop. See docs/frontage.md.
Metres in campus coordinates. Original lettering, no image overlays.
"""
import numpy as np

from bus_shelter import lettering

colors=dict(Silicate='b0b0aa', Verdigris='2b625f', Fabric='89a595', Frost='4f829e')


def finishes(texture):
    rng=np.random.default_rng(6152)
    j,i=np.indices((256,256))
    panel=rng.uniform(.85,.975,(4,4))[j//64,i//64]
    panel[(j%64==0)|(i%64==0)]*=.55
    panel[(j%64==1)|(i%64==1)]*=1.14
    panel[(((j+8)%32-16)**2+((i+8)%32-16)**2)<3]*=.54
    panel+=rng.normal(0,.045,panel.shape)
    return dict(Silicate=texture('Sheathing with form ties',panel))


def build(box,rod,arc,V,F,M,UV,palette):
    # Pale wall facing south. The entrance shown in the visitors' photographs
    # is on the east return, under a raised section at the north end.
    box('Road',86.1,46.6,-.08,20.8,32,.105)
    box('PierGrey',84,44.4,.014,9.23,18.66,.196)
    box('Silicate',84,44.4,.21,8.8,18.2,9.17)
    box('Rack',84,44.4,9.38,9.06,18.53,.23)
    box('Zinc',84,44.4,9.61,8.94,18.39,.041)
    for x in (79.58,88.42):
        box('PierPale',x,44.4,.18,.101,18.24,.31)
        box('PierPale',x,53.54,.18,.115,.084,9.15)
    box('GateSteel',84,53.535,4.352,8.82,.082,.063)
    box('Rack',80.64,53.574,.065,1.038,.146,2.444)
    box('Zinc',80.64,53.653,.097,.942,.051,2.328)
    box('GateSteel',81,53.705,1.096,.037,.093,.24)
    box('Zinc',80.64,53.78,2.56,1.31,.56,.071)
    box('Rack',84.11,53.525,6.17,.131,.149,.136)
    # Continuous upstairs glazing with a low row of operable sashes.
    box('GateSteel',84,53.56,6.033,7.96,.159,2.215)
    for i in range(6):
        x=80.733+i*1.307
        box('Glass',x,53.654,6.12,1.22,.068,2.05)
        box('Frame',x,53.69,6.83,1.244,.056,.065)
        if i<2:
            box('Frame',x,53.712,6.12,.05,.061,.71)
        if i in (0,1,4,5):
            for j in range(9):
                box('Fabric',x-.568+.142*j,53.691,6.94,.069,.012,1.217)
    # External service basket under the middle window.
    for x in (83.13,83.92,84.71):
        rod('Rack',(x,53.59,5.42),(x,54.45,6.034),.036)
        rod('Rack',(x,53.74,6.023),(x,54.47,6.023),.033)
    for i in range(12):
        x=83.13+1.58*i/11
        rod('Stainless',(x,54.462,6.023),(x,54.462,6.903),.017)
        rod('Zinc',(x,53.711,6.023),(x,54.462,6.023),.013)
    for z in (6.023,6.903):
        rod('Rack',(83.13,54.462,z),(84.71,54.462,z),.031)
    # Southern name board and dark metal coping.
    box('Rack',85.245,53.63,8.26,5.938,.24,1.116)
    box('Verdigris',85.245,53.761,8.318,5.824,.038,1.014)
    for text,h,w,t,mat in [('ROASTING COFFEE',9.122,4.18,.19,'Ivory'),
                           ('BRUNCH PASTA DESSERT',8.82,5.23,.186,'Ivory'),
                           ('CAFE IN WECA',8.484,5.21,.311,'Canvas')]:
        lettering(text,85.245,53.785,h,w,t,mat,V,F,M,UV,palette)

    # Lightwell and recessed entrance beside the stairs.
    box('Silicate',86.67,36.98,9.41,3.46,3.36,1.365)
    box('Rack',86.67,36.98,10.775,3.66,3.57,.17)
    for z in (.777,5.596):
        box('Frame',83.1,35.227,z,1.31,.177,2.775)
        box('Glass',83.1,35.13,z+.09,1.146,.055,2.605)
        box('Frame',83.1,35.06,z+.692,1.174,.053,.075)
        box('Frame',83.1,35.05,z+.09,.048,.055,.611)
    rod('Zinc',(80.1,35.149,.053),(80.1,35.149,9.323),.054)
    box('Metal',86.68,35.207,8.53,3.23,.215,1.797)
    lettering('CAFE IN WECA',86.68,35.089,9.57,2.98,.347,'Ivory',V,F,M,UV,palette,-1)

    # East storefront and rolled teal awning, order of the bays estimated.
    box('Verdigris',88.464,36.892,.193,.18,3.183,5.127)
    for i in range(20):
        box('Foil',88.567,36.888,2.57+.132*i,.031,3.153,.018)
    # Vertical green sign to the right of the curved vestibule. Reorient
    # the planar letters so their fronts point east and the text reads north.
    def east(text,x,b,h,w,t,mat):
        first=len(V)
        lettering(text,0,0,h,w,t,mat,V,F,M,UV,palette)
        for k in range(first,len(V)):
            u,v,z=V[k]
            V[k]=(x-v,u-b,z)
    box('Pole',88.613,36.9,4.72,.107,2.97,.44)
    east('CAFE IN WECA',88.671,36.9,4.94,2.814,.249,'Ivory')
    for i,word in enumerate(('ROASTING','BRUNCH','PASTA','1:1 CLASS')):
        east(word,88.593,36.87,3.47-.208*i,1.119,.13,'Ivory')
    box('Rack',88.71,36.88,4.231,.353,.26,.092)
    box('Ivory',88.826,36.88,4.198,.086,.185,.034)
    box('Dark',88.587,37.14,.111,.08,1.833,2.36)
    box('Smoke',88.636,37.14,.129,.055,1.677,2.265)
    box('GateSteel',88.71,37.57,.858,.102,.052,.77)
    for i in range(10):
        y=39.211+i*1.49
        box('Zinc',88.483,y,.13,.184,1.49,3.025)
        box('Glass',88.607,y,.249,.071,1.387,2.79)
        box('Frost',88.655,y,.25,.027,1.394,.917)
        box('Blue',88.679,y,.221,.043,1.394,.327)
        box('Frame',88.696,y,2.7,.035,1.407,.056)
    for i in range(12):
        y=36.09+i*1.508
        box('Frame',88.463,y,5.86,.153,1.511,2.257)
        box('LabPane',88.557,y,5.949,.081,1.417,2.08)
        box('Frame',88.611,y,6.724,.056,1.429,.07)
    # Sliding entrance underneath the awning. Leave the recessed cafe
    # door in view at the northern end of the awning.
    for y in (38.52,41.89):
        box('GateSteel',89.034,y,.05,1.122,.108,2.94)
        box('Glass',89.049,y,.194,1.057,.125,2.654)
        box('Frost',89.049,y,.192,1.057,.135,.773)
    for j in range(3):
        y=39.081+j*1.123
        box('Glass',89.552,y,.153,.092,1.041,2.722)
        box('Frost',89.608,y,.145,.035,1.063,.845)
        box('Blue',89.65,y,.147,.049,1.078,.307)
        box('Stainless',89.611,y,2.381,.061,1.094,.036)
    for y in (40.09,40.25):
        rod('GateSteel',(89.77,y,.982),(89.77,y,1.664),.024)
        for z in (.998,1.645):
            rod('Zinc',(89.58,y,z),(89.77,y,z),.016)
    for b in (36.251,37.997):
        box('Rack',88.689,b,.133,.111,.061,2.349)
    box('Zinc',88.743,37.136,.056,.824,1.961,.073)
    box('GateSteel',88.856,38.178,.071,.445,.394,1.526)
    box('Teal',89.084,38.178,.249,.018,.351,1.248)
    for k in range(6):
        box('Gold',89.103,38.178,.637+k*.12,.018,.258,.024)
    arc('Teal',89.18,40.2,2.968,1.765,3.515,.371)
    for y in (38.47,40.2,41.94):
        arc('Foil',89.18,y,3.003,1.785,.064,.371)
    for y in (38.498,39.636,40.704,41.91):
        box('GateSteel',89.62,y,.08,.107,.074,2.916)
    box('Zinc',89.637,40.17,2.832,.271,3.53,.136)
    for y in (41.979,49.58):
        rod('Rack',(88.718,y,.112),(88.718,y,9.451),.064)
        for z in (1.32,4.78,7.33):
            box('Zinc',88.623,y,z,.244,.172,.054)
    # Shallow pavement with tree grates and longitudinal guidance blocks.
    box('Interlock',96.067,42.76,-.12,5.911,32,.22)
    box('Tactile',94.14,42.76,.101,.291,32,.012)
    for k in range(4):
        box('Gold',94.04+k*.067,42.76,.112,.034,32,.005)
    for y in (29.83,38.64,47.35,56.01):
        box('Rack',97.312,y,.101,1.074,1.219,.021)
        for j in range(10):
            box('Zinc',96.861+.101*j,y,.122,.031,1.153,.015)
    for i in range(32):
        box('PierPale',98.992,27.26+i,-.094,.175,.993,.197)
    # Parking apron and white bay edges. Footprints are estimates.
    for x in (80.36,82.94,85.52,88.1):
        box('Ivory',x,58.73,.032,.083,4.85,.007)
        if x<88:
            box('Tyre',x+1.29,57.137,.032,1.551,.146,.095)
            for s in (-1,1):
                box('Ocher',x+1.29+s*.482,57.137,.127,.184,.154,.014)
