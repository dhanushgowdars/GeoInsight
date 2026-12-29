"""Contours and hillshade from AWS Terrain Tiles (step 2 of 3).
Needs: numpy scipy pillow contourpy shapely requests.

usage: build_terrain.py OUT_DIR SITE XMIN YMIN XMAX YMAX ZOOM INTERVAL_M SMOOTHING
Heights are for map context only. They are not survey data."""
import requests,numpy as np,io,math,json,sys
from PIL import Image,ImageFilter
from concurrent.futures import ThreadPoolExecutor
import contourpy
from shapely.geometry import LineString
from scipy.ndimage import gaussian_filter
OUT=sys.argv.pop(1)
name,x0,y0,x1,y1,z,step=sys.argv[1],*map(float,sys.argv[2:6]),int(sys.argv[6]),int(sys.argv[7])
n=2**z
tx=lambda lon:(lon+180)/360*n
ty=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
X0,X1,Y0,Y1=int(tx(x0)),int(tx(x1)),int(ty(y1)),int(ty(y0))
def get(a):
  r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{a[0]}/{a[1]}.png',timeout=30);r.raise_for_status()
  p=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float);return a,p[...,0]*256+p[...,1]+p[...,2]/256-32768
D=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256))
with ThreadPoolExecutor(12) as ex:
  for (a,b),p in ex.map(get,[(a,b) for a in range(X0,X1+1) for b in range(Y0,Y1+1)]): D[(b-Y0)*256:(b-Y0+1)*256,(a-X0)*256:(a-X0+1)*256]=p
px=lambda lon:(tx(lon)-X0)*256; py=lambda lat:(ty(lat)-Y0)*256
a,b,c,d=int(px(x0)),int(px(x1)),int(py(y1)),int(py(y0))
D=gaussian_filter(D,float(sys.argv[8]));D=D[c:d,a:b];print(D.shape,D.min(),D.max())
lon=lambda X:(X+a+.5)/256/n*360+X0/n*360-180
lat=lambda Y:math.degrees(math.atan(math.sinh(math.pi*(1-2*((Y+c+.5)/256+Y0)/n))))
res=156543.03*math.cos(math.radians((y0+y1)/2))/n
gy,gx=np.gradient(D,res);Zf=3
sl=np.arctan(Zf*np.hypot(gx,gy));asp=np.arctan2(gy,-gx)
H=np.zeros_like(D)
for az,w in((315,.6),(270,.2),(0,.2)):
  A=math.radians(360-az+90);H+=w*(math.cos(math.radians(45))*np.cos(sl)+math.sin(math.radians(45))*np.sin(sl)*np.cos(A-asp))
H=.5+.5*np.tanh((H-np.median(H))/(2.2*H.std()))
Image.fromarray((H*255).astype('uint8')).save(f'{OUT}/{name}_shade.webp',quality=62)
G=contourpy.contour_generator(z=D);out=[]
for lv in range(int(D.min()//step+1)*step,int(D.max())+1,step):
  for l in G.lines(lv):
    if len(l)<25: continue
    g=LineString(l).simplify(1.1)
    out.append([lv,[[round(lon(p[0]),5),round(lat(p[1]),5)] for p in g.coords]])
json.dump(dict(bounds=[lon(-.5),lat(D.shape[0]-.5),lon(D.shape[1]-.5),lat(-.5)],contours=out),open(f'{OUT}/{name}_terrain.json','w'))
print(name,len(out),sum(len(o[1]) for o in out))
