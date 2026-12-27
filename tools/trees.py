from PIL import Image,ImageDraw
from random import uniform as R,seed
import math
for i in range(3):
 seed(i)
 img=Image.new('RGBA',(1024,1024));d=ImageDraw.Draw(img)
 leaves=[]
 def branch(x,y,a,l,r,n):
  u=x+math.sin(a)*l;v=y-math.cos(a)*l
  d.line((x,y,u,v),fill=(76,63,48),width=int(r)+1)
  if n:
   for j in (-1,0,1):branch(u,v,a*.72+j*R(.35,.9),l*R(.59,.83),r*.64,n-1)
  else:leaves.append((u,v))
 branch(512,1024,0,235,29,6)
 for x,y in sorted(leaves,key=lambda p:-p[1]):
  k=R(.55,1)*(1.35-y/1100)
  for a in range(135):
   t=R(0,6.28);r=R(0,52)
   u=x+r*math.sin(t);v=y+r*math.cos(t)
   f=k*R(.6,1.4)*(1+(y-v)/125)
   d.ellipse((u,v,u+R(3,12),v+R(3,9)),tuple(int(c*f) for c in [(123,151,58),(99,145,65),(155,166,66)][i]))
 img.resize((512,512)).save('public/tree%d.webp'%i,quality=88)
