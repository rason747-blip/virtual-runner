# 빌드업 화면의 푸른 트랙을 그린다. 실제 우레탄 바닥과 잔디 사진(CC0)을 바닥에 깔고, 휘어지는 레인을 원근에 맞춰 얹는다
# 쓰는 법: python curve.py <받은 사진이 있는 곳> <내보낼 곳>
import sys,numpy as np
from PIL import Image
I,O=sys.argv[1]+'/',sys.argv[2]+'/'
def blur(x,s):
    f=[np.fft.fftfreq(n) for n in x.shape];return np.fft.ifft2(np.fft.fft2(x)*np.exp(-2*(np.pi*s)**2*(f[0][:,None]**2+f[1]**2))).real
lum=lambda n:np.asarray(Image.open(I+n).convert('RGB')).astype(float)@[.3,.59,.11]
t=lum('rubberized_track.jpg');h=blur(t-blur(t,9),.9);h/=h.std();h=np.clip(h,-2.6,2.6);e=np.roll(h,(-1,-1),(0,1))-np.roll(h,(1,1),(0,1));e=np.clip(-e/e.std(),-2.6,2.6);bump=.7*e+.45*np.where(h<0,h*1.3,h*.7)
g=lum('grass_ground.jpg');g=g-blur(g,7);turf=np.clip(g/g.std(),-1.7,2.4)
def mips(a):
    o=[a]
    while o[-1].shape[0]>4:b=o[-1];o.append((b[::2,::2]+b[1::2,::2]+b[::2,1::2]+b[1::2,1::2])/4)
    return o
def look(M,u,v,foot): # 멀수록 뭉개진 그림에서 가져와 자글거리지 않게 한다
    l=np.clip(np.log2(np.maximum(foot,1e-6)),0,len(M)-1.001);a=np.floor(l).astype(int);w=l-a;o=np.zeros(u.shape)
    for k in range(len(M)):
        for q,f in((k,1-w),(k-1,w)):
            m=a==q
            if m.any():
                n=M[k].shape[0];x,y=(u[m]*n)%n-.5,(v[m]*n)%n-.5;i,j=np.floor(x).astype(int),np.floor(y).astype(int);p,r=x-i,y-j;T=M[k]
                o[m]+=(T[j%n,i%n]*(1-p)*(1-r)+T[j%n,(i+1)%n]*p*(1-r)+T[(j+1)%n,i%n]*(1-p)*r+T[(j+1)%n,(i+1)%n]*p*r)*f[m]
    return o
W,H,S=1000,2100,2;HI,F,TOP,END=5.2,None,7.5,54 # 눈높이(m), 맨 위와 맨 아래의 내려다보는 각도
F=H/2/np.tan(np.radians((END-TOP)/2));P=np.radians((END+TOP)/2)
y,x=np.mgrid[0:H*S,0:W*S]/S+.25;a=(x-W/2)/F;b=(y-H/2)/F
dy=-np.sin(P)-b*np.cos(P);dz=np.cos(P)-b*np.sin(P);k=HI/-dy;X,Z=a*k,dz*k;px=k/F # 바닥 위의 자리(m)와 한 점의 크기
C,R0=(18.6,17.5),17.2;r=np.hypot(X-C[0],Z-C[1]);th=np.degrees(np.arctan2(Z-C[1],X-C[0]))%360
tile=3.4;col=np.array([25,106,182])*(1+.17*look(mips(bump),X/tile,Z/tile,px*1024/tile))[...,None]
n=(r-R0)/1.22;line=np.zeros(r.shape);LW=.075
near=np.abs(n-np.round(n))*1.22;line=np.clip((LW/2-near)/px+.5,0,1)*(r>R0-.1)*(n<8.1) # 레인은 여덟 개
for j,d in enumerate([212,206,199,193,226,232,219,186]): # 레인마다 어긋난 출발선
    line=np.maximum(line,np.clip((LW/2-np.abs(np.radians(th-d))*r)/px+.5,0,1)*(n>j)*(n<j+1))
curb=np.clip((.09-np.abs(r-R0+.05))/px+.5,0,1);line=np.maximum(line,curb)
grain=look(mips(bump),X/tile+.3,Z/tile+.1,px*1024/tile);white=np.array([238,244,250])*(1+.05*grain)[...,None]
v=(.62*line)[...,None];col=col*(1-v)+white*v # 글자가 위에 놓이므로 선은 한 톤 낮춘다
q=.5+.16*look(mips(turf),X/2.2,Z/2.2,px*1024/2.2)+.05*np.sign(np.sin((X+Z)*1.6));G=np.array([[30,66,16],[58,108,26],[92,150,38],[134,186,62]]);gr=np.stack([np.interp(q,np.linspace(0,1,4),G[:,i]) for i in range(3)],-1)
m=np.clip((R0-.13-r)/px+.5,0,1)[...,None];col=col*(1-m)+gr*m
col=col.reshape(H,S,W,S,3).mean((1,3))
Image.fromarray(np.clip(col,0,255).astype('u1')).save(O+'blue.jpg',quality=74,optimize=True,progressive=True)
