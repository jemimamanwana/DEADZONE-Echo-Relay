import cv2,numpy as np,sys
S="" # sheet.py name count : frames of name.mp4 as name.png, both in the current folder or at the given path
n,k=sys.argv[1],int(sys.argv[2])
c=cv2.VideoCapture(S+n+'.mp4'); fr=[]
while True:
    ok,f=c.read()
    if not ok: break
    fr.append(cv2.resize(f,(450,450)))
idx=[int(i) for i in np.linspace(0,len(fr)-1,k)]
for i in idx: cv2.putText(fr[i],str(i),(5,20),0,.6,(255,255,255),1)
t=[fr[i] for i in idx]; cv2.imwrite(S+n+'.png',np.vstack([np.hstack(t[r:r+4]) for r in range(0,k,4)])); print(len(fr))
