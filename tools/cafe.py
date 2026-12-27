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
    for y in (35.85,37.36,38.87,40.38,41.89):
        box('GateSteel',89.017,y,.05,1.122,.108,2.94)
        box('Glass',89.049,y,.194,1.057,.125,2.654)
        box('Frost',89.049,y,.192,1.057,.135,.773)
    for j in range(4):
        y=36.605+j*1.51
        box('Glass',89.552,y,.153,.092,1.401,2.722)
        box('Frost',89.608,y,.145,.035,1.398,.845)
        box('Stainless',89.611,y,2.381,.061,1.398,.036)
    arc('Teal',89.18,38.87,2.968,1.765,6.186,.371)
    for y in (35.79,38.87,41.94):
        arc('Foil',89.18,y,3.003,1.785,.064,.371)
    for y in (36.18,37.41,39.41,41.47):
        box('Metal',89.697,y,.08,.061,.054,2.916)
    # Parking apron and white bay edges. Footprints are estimates.
    for x in (80.36,82.94,85.52,88.1):
        box('Ivory',x,58.73,.032,.083,4.85,.007)
        if x<88:
            box('Tyre',x+1.29,57.137,.032,1.551,.146,.095)
            for s in (-1,1):
                box('Ocher',x+1.29+s*.482,57.137,.127,.184,.154,.014)
