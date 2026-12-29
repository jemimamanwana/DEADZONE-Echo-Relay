# sheet2.py out height file... : side-by-side contact sheet of captures
import sys
from PIL import Image
o,h=sys.argv[1],int(sys.argv[2]); im=[]
for f in sys.argv[3:]:
    i=Image.open(f).convert('RGB'); im.append(i.resize((round(i.width*h/i.height),h),Image.LANCZOS))
c=min(4,len(im)); w=im[0].width; r=(len(im)+c-1)//c
s=Image.new('RGB',(w*c,h*r))
for k,i in enumerate(im): s.paste(i,(k%c*w,k//c*h))
s.save(o,quality=88)
