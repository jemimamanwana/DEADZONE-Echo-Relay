# Works on local captures that are not in the repository.
# grid.py out cell names... : contact sheet of final/ captures. Run from the project folder; `out` is a file path.
import sys
from PIL import Image
D="devpost/media/city-art/"
o,c,n=sys.argv[1],int(sys.argv[2]),sys.argv[3:]
k=2 if len(n)<5 else 3
s=Image.new('RGB',(c*k,c*((len(n)+k-1)//k)))
for i,f in enumerate(n): s.paste(Image.open(D+f+'.jpg').convert('RGB').resize((c,c)),(i%k*c,i//k*c))
s.save(o)
