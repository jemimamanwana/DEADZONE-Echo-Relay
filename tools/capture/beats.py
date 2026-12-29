# beats.py video start step count : frames as a sheet
import cv2,numpy as np,sys
n,a,s,k=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
c=cv2.VideoCapture(n+'.mp4'); fr=[]
while True:
    ok,f=c.read()
    if not ok: break
    fr.append(cv2.resize(f,(560,560),interpolation=cv2.INTER_AREA)[150:520])
t=[]
for i in range(k):
    j=min(a+i*s,len(fr)-1); f=fr[j].copy(); cv2.putText(f,str(j),(5,20),0,.6,(255,255,255),1); t.append(f)
while len(t)%4: t.append(np.zeros_like(t[0]))
cv2.imwrite(n+'b.png',np.vstack([np.hstack(t[r:r+4]) for r in range(0,len(t),4)]))
