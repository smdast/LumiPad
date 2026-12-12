# Procedural gradient meshes for the built-in wallpaper and app tile.
import numpy as np
from PIL import Image,ImageDraw
def rgb(s):
    return np.array(list(bytes.fromhex(s)),dtype=np.float32)
def ramp(v,*stops):
    p,c=zip(*stops)
    return np.stack([np.interp(v,p,q) for q in zip(*map(rgb,c))],axis=2).astype('f')
def mix(a,b,k):
    k=np.clip(k,0,1)[...,None]
    return a*(1-k)+b*k
def mesh(x,y):
    d=np.sqrt(((x-.29)*1.38)**2+((y-.14)*1.14)**2)
    a=ramp(d,(0,'77ecff'),(.24,'288efa'),(.47,'4446d5'),(.68,'271379'),(1.1,'090e42'))
    u=x+.32*np.sin(3.6*y-.6)-.58*y
    a=mix(a,ramp(u,(-.4,'0c124a'),(0,'0d34bb'),(.15,'136cf2'),(.22,'71e6ff'),(.231,'e0ffff')), (.23-u)*230)
    # A copper and violet arc
    d=np.hypot((x-1.22)*1.54,(y+.31)*.93)
    a=mix(a,ramp(d,(0,'390368'),(.53,'992ca4'),(.79,'ff6086'),(.96,'ff976c'),(1.02,'ffce94'),(1.04,'ffeff1')),(1.04-d)*240)
    # Long iridescent curl
    w=y-.52+.235*np.sin(x*4.72-3.15)+.39*(x-.5)
    s=ramp(w,(-.15,'2c2b91'),(-.055,'6f67ef'),(-.012,'bfb5ff'),(0,'f1e4ff'),(.025,'bbbaff'),(.12,'8075f4'),(.31,'4623b3'),(.5,'230d75'))
    s=mix(s,ramp(w,(-.2,'091e66'),(-.045,'126ece'),(0,'8bfbff'),(.02,'47e6fc'),(.12,'1486f3'),(.29,'1226a5'),(.45,'0c0a47')),1.35-x*2.15)
    a=mix(a,s,(w+.14)*6.9)
    # Rolling foreground
    v=y-.91+.25*np.sin(5*x-3.3)+.59*(x-.45)
    front=ramp(v,(0,'eeefff'),(.014,'afc1ff'),(.075,'7465ed'),(.22,'3528c8'),(.37,'1c107a'),(.61,'0e093c'))
    front=mix(front,ramp(v,(0,'fffdde'),(.03,'ffbda4'),(.17,'fd668d'),(.27,'cf3d9a'),(.51,'422394')),x*3.8-2.45)
    a=mix(a,front,(v+.002)*340)
    u=y-.955+.13*np.cos(x*5.3-.51)+.69*(x-.32)
    a=mix(a,ramp(u,(0,'adfaff'),(.018,'3cc6fe'),(.1,'166bfb'),(.26,'102ac5'),(.54,'150f5a')),(u+.003)*230)
    return a
W,H=2880,1920
a=np.empty((H,W,3),'uint8')
for i in range(0,H,96):
    y,x=np.mgrid[i:i+96,0:W].astype('f')
    a[i:i+96]=np.clip(mesh(x/W,y/H)+np.random.default_rng(i).normal(0,.92,(96,W,1)),0,255)
Image.fromarray(a).save('www/flow.jpg',quality=95,subsampling=0)
y,x=np.mgrid[0:256,0:256].astype('f')/256
im=Image.fromarray(mesh(x,y).astype('uint8')).convert('RGBA')
mask=Image.new('L',(256,256));ImageDraw.Draw(mask).rounded_rectangle((0,0,255,255),59,255)
im.putalpha(mask)
draw=ImageDraw.Draw(im)
for x in (58,137):
    for y in (58,137):
        draw.rounded_rectangle((x,y,x+60,y+60),16,'white')
im.save('lumi.ico',sizes=[(i,i) for i in [16,24,32,48,64,128,256]])
