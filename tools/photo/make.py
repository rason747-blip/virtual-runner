# 달리기 화면의 바닥 사진을 만든다. 쓰는 법: python make.py <받은 사진이 있는 곳> <내보낼 곳>
#   running_track.jpg, rubberized_track.jpg  Poly Haven (CC0)  https://polyhaven.com/a/running_track  https://polyhaven.com/a/rubberized_track
#   sgrass.png  linolafett 의 잔디 사진(CC0). scikit-image v0.22.0 의 skimage/data/grass.png (흑백 512x512)
import sys,numpy as np
from PIL import Image
I,O=sys.argv[1]+'/',sys.argv[2]+'/'
L=lambda n:np.asarray(Image.open(I+n).convert('RGB')).astype(float)
def tile(x,w): # 가장자리를 겹쳐 이어 붙인 자리가 보이지 않게 한다
    r=np.linspace(0,1,w);r=r*r*(3-2*r)
    for ax in(0,1):
        x=np.moveaxis(x,ax,0);n=len(x)-w;k=r.reshape(-1,*[1]*(x.ndim-1));m=x[:n].copy();m[:w]=x[:w]*np.sqrt(k)+x[n:]*np.sqrt(1-k)-(np.sqrt(k)+np.sqrt(1-k)-1)*x.mean((0,1));x=np.moveaxis(m,0,ax)
    return x
def blur(x,s):
    f=[np.fft.fftfreq(n) for n in x.shape[:2]];g=np.exp(-2*(np.pi*s)**2*(f[0][:,None]**2+f[1]**2));return np.fft.ifft2(np.fft.fft2(x,axes=(0,1))*g[...,None],axes=(0,1)).real
def save(x,n,q=80): Image.fromarray(np.clip(x,0,255).astype('u1')).save(O+n,quality=q,optimize=True,progressive=True)
# 잔디: 원본이 흑백이라 잔디의 초록을 입힌다
g=L('sgrass.png');g=g-blur(g,60)*.8;g=tile(g,64)[...,0];a,b=np.percentile(g,(1,99));g=np.clip((g-a)/(b-a),0,1)
C=np.array([[12,28,14],[24,56,26],[38,82,34],[58,106,44],[92,140,64],[150,184,108]]);save(np.stack([np.interp(g,np.linspace(0,1,6),C[:,i]) for i in range(3)],-1),'grass.jpg')
# 트랙: 고무 알갱이는 그대로 두고 앱의 붉은색으로 맞춘다
t=L('rubberized_track.jpg')[:640,:640];t=t-blur(t,80)*.7;t=tile(t,64);d=(t-t.mean((0,1)))@[.3,.59,.11];save(np.array([190,62,42])*(1+np.clip(d/d.std()*.085,-.4,.4))[...,None],'track.jpg')
# 흰 선: 실제 트랙에 칠해진 선
r=L('running_track.jpg');y=int(r[400:640].mean((1,2)).argmax())+400;s=r[y-13:y+13].transpose(1,0,2).mean(2)
base=np.median(np.r_[s[:,:2].ravel(),s[:,-2:].ravel()]);al=np.clip((s-base-14)/(np.percentile(s,92)-base-14),0,1);w=np.zeros((*s.shape,4));w[...,:3]=np.array([255,247,238])*(.9+.1*al[...,None]);w[...,3]=al*255
Image.fromarray(w.astype('u1'),'RGBA').resize((13,512),Image.LANCZOS).save(O+'line.png',optimize=True);print(y,al.mean(0).round(2))
