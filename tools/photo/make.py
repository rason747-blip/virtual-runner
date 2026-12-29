# 달리기 화면의 바닥 사진을 만든다. 쓰는 법: python make.py <받은 사진이 있는 곳> <내보낼 곳>
#   running_track.jpg, rubberized_track.jpg  Poly Haven (CC0)  https://polyhaven.com/a/running_track  https://polyhaven.com/a/rubberized_track
#   grass_ground.jpg  Poly Haven (CC0)  https://polyhaven.com/a/grass_ground
import sys,numpy as np
from PIL import Image
I,O=sys.argv[1]+'/',sys.argv[2]+'/'
L=lambda n:np.asarray(Image.open(I+n).convert('RGB')).astype(float)
def blur(x,s):
    f=[np.fft.fftfreq(n) for n in x.shape[:2]];g=np.exp(-2*(np.pi*s)**2*(f[0][:,None]**2+f[1]**2));return np.fft.ifft2(np.fft.fft2(x,axes=(0,1))*g[...,None],axes=(0,1)).real
def save(x,n,q=80): Image.fromarray(np.clip(x,0,255).astype('u1')).save(O+n,quality=q,optimize=True,progressive=True)
lum=lambda x:x@[.3,.59,.11]
norm=lambda x:x/np.abs(x).std()
# 위에서 내려다본 운동장의 비율에 맞춘다. 레인 하나(1.22 m)가 화면에서 약 94 px 이므로 잔디 잎은 점처럼 촘촘해야 한다
# 잔디: 짧게 깎은 실제 잔디밭. 누렇게 마른 얼룩은 펴고 푸른 잔디의 색을 입힌다
g=lum(L('grass_ground.jpg'))[...,None];g=g-blur(g,7);g=np.clip(g[...,0]/g.std(),-1.7,2.4)
m=lum(L('grass_ground.jpg'))[...,None];m=(blur(m,30)-blur(m,160))[...,0];m=np.clip(m/m.std(),-2,2) # 은은한 얼룩은 조금만 남긴다
x=np.clip(.46+.15*g+.02*np.maximum(m,-.5),0,1);C=np.array([[16,36,14],[32,62,24],[50,90,34],[70,116,46],[98,146,64],[136,176,92]])
save(np.asarray(Image.fromarray(np.stack([np.interp(x,np.linspace(0,1,6),C[:,i]) for i in range(3)],-1).astype('u1')).resize((640,640),Image.LANCZOS)).astype(float),'grass.jpg',82)
# 트랙: 고무 알갱이가 박힌 실제 우레탄 바닥. 알갱이는 잘고 또렷하게, 넓은 얼룩은 없앤다
t=lum(L('rubberized_track.jpg'))[...,None];d=(t-blur(t,3))[...,0];k=np.clip(d/d.std(),-3,3);k=np.where(k<0,k*1.25,k*.8)
save(np.array([184,66,45])*(1+.095*k)[...,None],'track.jpg',82)
# 첫 화면과 완료 화면의 큰 빨간 면: 같은 바닥을 가까이서 본 것. 왼쪽 위에서 빛이 들어 알갱이가 오돌토돌하게 도드라진다
N=1024;K=112;rng=np.random.default_rng(5) # 한 변에 K 개씩 박힌 고무 알갱이. K 가 작을수록 알갱이가 굵다
c=N/K;P=rng.uniform(-.05,1.05,(K,K,2));T=rng.normal(size=(K,K));Z=rng.uniform(.72,1.35,(K,K));wob=[blur(rng.normal(size=(N,N,1)),1.6)[...,0] for _ in'ab'];wob=[w/w.std()*1.1 for w in wob]
yy,xx=np.mgrid[0:N,0:N].astype(float);yy,xx=yy+wob[0],xx+wob[1];gy,gx=np.floor(yy/c).astype(int),np.floor(xx/c).astype(int)
d1=np.full((N,N),1e9);d2=d1.copy();tone=np.zeros((N,N))
for a in range(-2,3):
    for q in range(-2,3):
        u,v=(gy+a)%K,(gx+q)%K;d=np.hypot((gy+a+P[u,v,0])*c-yy,(gx+q+P[u,v,1])*c-xx)*Z[u,v];n=d<d1;d2=np.where(n,d1,np.minimum(d2,d));tone=np.where(n,T[u,v],tone);d1=np.where(n,d,d1)
top=np.clip((d2-d1)/(.62*c),0,1)**.6 # 알갱이 윗면은 도톰하고 사이는 패였다
h=t-blur(t,9);h=blur(h,.9)[...,0];h=np.clip(h/h.std(),-2.4,2.4) # 실제 트랙 사진의 잔 결
z=blur((top+.16*tone+.10*h)[...,None],.7)[...,0];e=np.roll(z,(-1,-1),(0,1))-np.roll(z,(1,1),(0,1));e=np.clip(e/e.std(),-2.4,2.4) # 왼쪽 위에서 드는 빛
b=np.array([196,65,44])*(1+.085*e+.055*np.clip(tone,-2,2)+.035*h-.26*(1-top)**2)[...,None]+np.array([22,20,16])*np.clip(e-1.3,0,1)[...,None]
save(b,'rubber.jpg',80)
# 흰 선: 반듯한 가장자리, 칠은 실제 트랙 선의 결
r=L('running_track.jpg');y=int(r[400:640].mean((1,2)).argmax())+400;p=lum(r[y-4:y+4]).T;p=(p-p.mean())/p.std()
W=10;q=np.asarray(Image.fromarray(np.clip(128+p*24,0,255).astype('u1')).resize((W,512),Image.LANCZOS)).astype(float)/128-1
w=np.zeros((512,W+2,3+1));w[...,:3]=np.array([248,243,234]);w[:,1:-1,:3]*=(1+.05*np.clip(q,-1.5,1))[...,None];w[...,3]=255;w[:,[0,-1],3]=110
Image.fromarray(np.clip(w,0,255).astype('u1'),'RGBA').save(O+'line.png',optimize=True)
