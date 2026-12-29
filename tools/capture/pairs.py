# Works on local captures that are not in the repository.
import os,sys
from PIL import Image,ImageDraw,ImageFont
R='devpost/media/city-art/'
f=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',30)
def pair(a,b,out,la,lb):
    A,B=[Image.open(p).convert('RGB') for p in(a,b)]
    h=900; A,B=[i.resize((round(i.width*h/i.height),h),Image.LANCZOS) for i in(A,B)]
    c=Image.new('RGB',(A.width+B.width+12,h+52),(18,22,28)); c.paste(A,(0,52)); c.paste(B,(A.width+12,52))
    d=ImageDraw.Draw(c); d.text((14,6),la,font=f,fill='white'); d.text((A.width+26,6),lb,font=f,fill='white'); c.save(out,quality=90); return c
P=[]
for n in ['01-city-online','04-blackout','07-recording-echo','10-echo-and-hand','11-hospital-online','14-finale-two-echoes','15-finale-connected','16-whole-city-online']:
    P.append(pair(R+f'baseline/{n}.jpg',R+f'final/{n}.jpg',R+f'pairs/{n}.jpg','Before','After'))
P.append(pair(R+'final/11-hospital-online.jpg',R+'final/16-whole-city-online.jpg',R+'pairs/hospital-vs-whole-city.jpg','First win: hospital only','Last win: whole city'))
w=760
t=[p.resize((w,round(p.height*w/p.width))) for p in P]; H=max(i.height for i in t)
s=Image.new('RGB',(w*3+16,(H+8)*3)); [s.paste(i,((k%3)*(w+8),(k//3)*(H+8))) for k,i in enumerate(t)]
s.save(sys.argv[1],quality=88); print(s.size,[p.size for p in P][:2])
