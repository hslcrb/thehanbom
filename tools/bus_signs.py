"""Generate original route display graphics for the Blender bus model."""
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from pathlib import Path
folder=Path('/tmp/hanbom-bus')
folder.mkdir(exist_ok=True)
def draw(name,size,bg,lines,grid=False):
    im=Image.new('RGB',size,bg)
    d=ImageDraw.Draw(im)
    for x,y,h,text,tint in lines:
        font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',h,index=1)
        d.text((x,y),text,font=font,fill=tint,anchor='mm')
    if grid:
        for x in range(0,size[0],5):d.line((x,0,x,size[1]),fill=bg)
        for y in range(0,size[1],5):d.line((0,y,size[0],y),fill=bg)
    im.save(folder/(name+'.png'))
teal='#008977'
draw('LED',(1024,160),'#110f12',[(153,68,144,'88','#ff8c29'),(643,71,103,'수원역 방면','#ff5723')],True)
draw('side',(1024,176),'#122427',[(153,69,148,'88','#78ffdc'),(661,45,56,'한봄고   권선구청   탑동','#f8fbff'),(661,121,65,'서호중  →  수원역','#9affcc')])
draw('route',(1024,114),'#f2f5f0',[(119,48,91,'88',teal),(615,51,51,'한봄고  〉 권선구청  〉 수원역','#183344')])
draw('number',(240,146),'#123337',[(120,59,135,'88','white')])
draw('plate',(384,180),'#f5c439',[(189,78,85,'HB  0088','#24333d')])
draw('exit',(168,180),teal,[(85,36,54,'하차','white'),(85,108,87,'↓','white')])
draw('board',(168,180),'#245587',[(85,36,54,'승차','white'),(85,116,85,'↑','white')])
rng=np.random.default_rng(82)
v=118+rng.normal(0,15,(256,256))
v[::6,:]+=5
Image.fromarray(np.clip(v[:,:,None]*[.81,.93,1.02],0,255).astype('uint8')).save(folder/'floor.png')
