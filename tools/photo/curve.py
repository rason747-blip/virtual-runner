# 빌드업 화면의 푸른 트랙을 그린다. 실제 우레탄 바닥과 잔디 사진(CC0)을 바닥에 깔고, 휘어지는 레인을 원근에 맞춰 얹는다
# 쓰는 법: python curve.py <받은 사진이 있는 곳> <내보낼 곳> [gold]   gold 를 붙이면 인터벌 화면의 황금색 직선 트랙, green 은 존2 화면의 비스듬한 초록 트랙
import sys,numpy as np
from PIL import Image
I,O=sys.argv[1]+'/',sys.argv[2]+'/';GREEN='green' in sys.argv[3:];GOLD=GREEN or 'gold' in sys.argv[3:]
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
if GOLD:H,HI,TOP,END=2100,4.6,2.6,59.5
H0,H=H,2560 # 구도는 H0 로 잡고 발밑 쪽으로 더 그려 둔다. 주소창 뒤까지 덮고도 남아야 한다
F=H0/2/np.tan(np.radians((END-TOP)/2));P=np.radians((END+TOP)/2)
y,x=np.mgrid[0:H*S,0:W*S]/S+.25;a=(x-W/2)/F;b=(y-H0/2)/F
dy=-np.sin(P)-b*np.cos(P);dz=np.cos(P)-b*np.sin(P);k=HI/-dy;X,Z=a*k,dz*k
if GREEN:w=np.radians(17);X,Z=X*np.cos(w)-Z*np.sin(w)+3.1,X*np.sin(w)+Z*np.cos(w) # 레인이 비스듬히 흐른다
px=k/F # 바닥 위의 자리(m)와 한 점의 크기
C,R0=(18.6,17.5),17.2;r=np.hypot(X-C[0],Z-C[1]);th=np.degrees(np.arctan2(Z-C[1],X-C[0]))%360
rng=np.random.default_rng(7)
def cloud(n,sx,sy): # 이어 붙여도 표가 나지 않는 불규칙한 얼룩. sx, sy 가 다르면 한쪽으로 길쭉하다
    f=[np.fft.fftfreq(n) for _ in'ab'];a=np.fft.ifft2(np.fft.fft2(rng.normal(size=(n,n)))*np.exp(-2*np.pi**2*((f[0][:,None]*sy)**2+(f[1]*sx)**2))).real;return a/a.std()
tile=2.6;uv=(X/tile,Z/tile,px*1024/tile);G1,G2,G3=[look(mips(cloud(1024,k,k)),uv[0]+o,uv[1]+o*.7,uv[2]) for k,o in((1.3,0),(1.5,.37),(2.6,.61))] # 알갱이마다 다른 색과 밝기
B=look(mips(bump),*uv);n=(r-R0)/1.22;arc=np.radians(th)*r
if GOLD:n=X/1.22+40;arc,r=Z,X # 곧은 레인. 가운데 선이 화면 한가운데로 뻗는다
far=lambda c,u,v,m:look(mips(c),u/m,v/m,px*c.shape[0]/m)
wide=far(cloud(512,34,34),X,Z,17.3)+.7*far(cloud(512,11,11),Z,X,9.1);run=far(cloud(512,60,3.2),arc,r,13.7) # 넓은 색 차이, 뛰는 방향으로 난 자국
lane=np.array([.2,-.5,.4,-.1,.6,-.4,.1,.5,0,0])[(n%8).astype(int) if GOLD else np.clip(n,0,9).astype(int)];mid=np.exp(-((n%1-.5)/.2)**2)*(GOLD|(n<8)) # 레인마다 조금씩 다르고, 가운데가 발길에 바랬다
sun=(x/W-.5)*.5-(y/H0-.42)*.55 # 오른쪽 위에서 드는 빛
if GOLD:sun,wide,run=sun*.45,wide*.38,run*.45
tone=1+.022*wide+.016*run+.022*lane+.26*sun+(.085*B+.06*G1 if GOLD else .15*B+.10*G1)
hue=.5+.17*G2+.04*wide+.09*mid+.035*run+.25*sun
C3=np.array([[26,92,58],[40,122,78],[74,152,104]] if GREEN else [[198,132,14],[219,155,24],[236,180,52]] if GOLD else [[14,80,146],[22,112,172],[50,146,194]]);col=np.stack([np.interp(hue,[0,.5,1],C3[:,k]) for k in range(3)],-1)*tone[...,None]
pale=np.clip((G3-1.25)*1.3,0,1)[...,None]*.42;col=col*(1-pale)+np.array([140,196,158] if GREEN else [250,214,112] if GOLD else [118,182,212])*pale # 드문드문 바랜 알갱이
dark=np.clip((-G3-1.35)*1.3,0,1)[...,None]*.40;col=col*(1-dark)+np.array([14,56,36] if GREEN else [150,88,6] if GOLD else [8,44,84])*dark
START,FAR,BEND=9.2,50,30;LW=.075;rough=.0022*G1+.0022*G3 # 칠의 가장자리는 알갱이를 따라 우툴두툴하다
near=np.abs(n-np.round(n))*1.22;cov=lambda d,half:np.clip((half-d+rough)/px+.5,0,1)
if GOLD:
    line=np.maximum(cov(near,LW/2)*(np.abs(n-40)<(40 if GREEN else 4.1)),cov(np.abs(Z-START),LW/2))
    for k in range(0 if GREEN else 5):d=np.abs(np.hypot(X-BEND,Z-FAR)-BEND+1.22*k);line=np.maximum(line,cov(d,LW/2)*(Z<FAR)*(X>0)*(Z>START+3)) # 저 멀리 오른쪽으로 갈라지는 곡선 주로
else:
  line=cov(near,LW/2)*(r>R0-.1)*(n<8.1) # 레인은 여덟 개
  for j,d in enumerate([212,206,199,193,226,232,219,186]): # 레인마다 어긋난 출발선
      line=np.maximum(line,cov(np.abs(np.radians(th-d))*r,LW/2)*(n>j)*(n<j+1))
  line=np.maximum(line,np.where(r<R0-.05,1.,cov(np.abs(r-R0+.05),.09)))
wear=far(cloud(512,14,14),X,Z,6.7)+.8*far(cloud(512,24,5),arc,r,5.3) # 많이 밟힌 곳일수록 칠이 벗겨졌다
left=np.clip(.98-.13*np.clip(wear,-1,3)+.20*np.minimum(B,.6)+.17*G2-.24*np.clip(-G3-.6,0,1.4),.10,1) # 알갱이 틈으로 바닥이 비친다
white=np.array([232,236,234])*(1-.035*np.clip(wear,-1,2)+.05*G1)[...,None]
v=((.66 if GOLD else .76)*line*left)[...,None];col=col*(1-v)+white*v # 글자가 위에 놓이므로 선은 한 톤 낮춘다
# 잔디: 풀 다발마다 색이 다르고, 넓게는 볕에 바랜 곳과 짙은 곳이 섞인다. 깎은 자국은 아주 희미하게만
T1=look(mips(turf),X/2.6,Z/2.6,px*600/2.6);T2=look(mips(cloud(1024,1.2,1.2)),Z/3.1+.4,X/3.1,px*700/3.1);tuft=far(cloud(512,2.2,2.2),X,Z,3.7);patch=far(cloud(512,30,30),X,Z,15.1)+.6*far(cloud(512,10,10),Z,X,8.3)
mow=np.tanh(1.6*np.sin((X+Z)*1.6+.5*patch))
q=np.clip(.47+.15*T1+.10*T2+.040*tuft+.040*patch+.020*mow+.10*sun,0,1);G=np.array([[26,62,18],[52,104,28],[86,148,40],[126,184,60],[168,210,96]])
gr=np.stack([np.interp(q,np.linspace(0,1,5),G[:,i]) for i in range(3)],-1)
dry=np.clip(.09*patch+.07*tuft+.09*T2-.07,0,.30)[...,None];gr=gr*(1-dry)+np.array([170,172,88])*(.75+.5*q)[...,None]*dry # 볕에 마른 풀
m=0 if GOLD else np.clip((R0-.13-r+.012*tuft+.014*T2)/np.maximum(px,.012)+.5,0,1)[...,None]
sh=0 if GOLD else np.exp(-np.maximum(R0-.13-r,0)/.10)[...,None]*.22;col=col*(1-m)+gr*(1-sh)*m # 풀이 테두리를 들쭉날쭉 덮는다
col=255*(1-(1-np.clip(col*np.array([1.055,1.05,1.03]),0,255)/255)**1.07)+np.array([5,4,0])*np.clip(.5+sun,0,1)[...,None] # 화창한 여름 볕
col=col.reshape(H,S,W,S,3).mean((1,3))
Image.fromarray(np.clip(col,0,255).astype('u1')).save(O+('green.jpg' if GREEN else 'gold.jpg' if GOLD else 'blue.jpg'),quality=74,optimize=True,progressive=True)
