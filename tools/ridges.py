"""Extend the visible DEM and refine uplands after tools/map.py. See docs/ridges.md."""
from pathlib import Path
import math

import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from PIL import Image

ROOT = Path('public')
CACHE = Path('/tmp')


def projection(x, z):
    return 126.97 + x / 88700, 37.26 - z / 111000


def pixel(x, z):
    lon, lat = projection(x, z)
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * 1024
    return ((lon + 180) / 360 * 2048 - 1744) * 256, (y - 793) * 256


def base_terrain():
    height = np.zeros((1280,1280), dtype='f')
    for j in range(5):
        for i in range(5):
            file = CACHE / f'{1744+i}-{793+j}.png'
            r,g,b = np.asarray(Image.open(file), dtype='f').transpose(2,0,1)
            height[j*256:(j+1)*256, i*256:(i+1)*256] = r*256+g+b/256-32768
    return Image.fromarray(height)


def project(src, band, dest, grid, resampling):
    reproject(rasterio.band(src,band), dest, dst_transform=grid, dst_crs='EPSG:4326',
              resampling=resampling, init_dest_nodata=False)


def sample(territory, step, count):
    # Centre the sample at each vertex, including both outside corners.
    h = step*count/2
    a,b,c,d = 5120-h,-h,5120+h,h
    box = (*pixel(a,b),*pixel(c,d))
    # Match map.py's six-tile origin. Pillow quantises fractional offsets
    # before filtering, so even an integer shift can flip a rounded metre.
    if step==40:
        territory = territory.crop((256,256,1024,768))
        box = tuple(x-256 for x in box)
    original = np.asarray(territory.resize((count,count),Image.Resampling.BILINEAR,box=box))
    grid = rasterio.transform.from_bounds(*projection(a,d),*projection(c,b),count,count)
    surface = np.full_like(original, -1.)
    for east in [126,127]:
        with rasterio.open(CACHE/f'Copernicus_DSM_COG_10_N37_00_E{east}_00_DEM.tif') as src:
            project(src,1,surface,grid,Resampling.bilinear)
    # A surface model may include roof heights. Retain bare terrain under
    # the city and blend on the flanks, using the old DEM as the mask.
    t = np.clip((original-130)/70,0,1)
    delta = np.where(surface>0, np.clip(surface-original,-35,35), 0)
    result = original + delta*t*t*(3-2*t)
    return result.clip(0,1000).round().astype('<i2')


def outskirts():
    size = 2048
    grid = rasterio.transform.from_bounds(*projection(-25600,30720),
        *projection(35840,-30720),size,size)
    image = np.zeros((3,size,size), dtype='uint8')
    labels = np.zeros((size,size), dtype='uint8')
    with rasterio.open(CACHE/'suwon.tif') as src:
        for i in src.indexes:
            project(src,i,image[i-1],grid,Resampling.average)
    with rasterio.open(CACHE/'land.tif') as src:
        project(src,1,labels,grid,Resampling.mode)
    img = image.transpose(1,2,0).astype('f')
    outside = img.max(axis=-1)==0
    img = img*.88 + [25,23,20]
    fallback = np.full_like(img, [134,136,110])
    for label,tint,amount in [
        (10,[78,110,65],.38),(30,[113,140,74],.34),(40,[143,148,87],.28),
        (50,[164,154,142],.34),(80,[53,99,99],.52)]:
        valid = labels==label
        img[valid] = (1-amount)*img[valid]+amount*np.array(tint)
        fallback[valid] = tint
    # Western edge lies outside Sentinel tile 52SCG. Use only land cover there.
    img[outside] = fallback[outside]
    Image.fromarray(np.clip(img,0,255).astype('uint8')).save(ROOT/'outskirts.webp',quality=84)
    print('WorldCover-only area',round(100*outside.mean(),2),'%')


if __name__ == '__main__':
    terrain = base_terrain()
    heights = sample(terrain,40,513)
    ring = sample(terrain,160,385)
    ring[128:257,128:257] = heights[::4,::4]
    ring.tofile(ROOT/'outskirts.bin')
    heights.tofile(ROOT/'heights.bin')
    outskirts()
