from PIL import Image,ImageDraw
import json,numpy as np
data=json.load(open('public/suwon.json'))
h=Image.frombytes('I;16',(513,513),open('public/heights.bin','rb').read())
a=np.array(h.convert('F').resize((2048,2048)))
base=np.clip((a-55)/85,0,1)[:,:,None]
rgb=np.array([157,152,133])*(1-base)+base*[73,101,64]
im=Image.fromarray(rgb.astype('uint8')).resize((8192,8192))
d=ImageDraw.Draw(im)
for k,*p in data:
 if type(k)==int:continue
 xy=[(round((x+5120)*.4),round((y+10240)*.4)) for x,y in zip(p[::2],p[1::2])]
 if k=='s':d.line(xy,'#568582',3)
 else:d.polygon(xy,dict(g='#8f995e',f='#435e39',w='#427775')[k])
for k,*p in data:
 if type(k)!=int:continue
 xy=[(round((x+5120)*.4),round((y+10240)*.4)) for x,y in zip(p[::2],p[1::2])]
 if k>0:d.polygon(xy,'#746e62')
 else:
  d.line(xy,'#b4ac98',int(-k*.4)+2)
  d.line(xy,'#565658',max(1,int(-k*.4)))
  if k<=-14:d.line(xy,'#bb995d',1)
im.resize((1600,1600)).save('public/map.webp',quality=90)
for i in range(2):
 for j in range(2):
  im.crop((4096*i,4096*j,4096*(i+1),4096*(j+1))).save(f'public/map{i}{j}.webp',quality=93)
