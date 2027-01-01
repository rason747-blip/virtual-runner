# 친구가 지나는 길(앞뒤 ±59m, 오른쪽)의 귀 울림 표. 왼발, 오른발, 머리(숨, 말)를 따로 만든다
import numpy as np,struct
from prep import *
R=np.load('all.npy',allow_pickle=True).item();F='/home/user/runner-next/';f=np.fft.rfftfreq(N,1/44100)
P,STEP,TF,TH=89,.12,224,480
old=open(F+'ios/js/hrtf.bin','rb').read() if __import__('os').path.exists(F+'ios/js/hrtf.bin') else open('old.bin','rb').read();open('old.bin','wb').write(old)
O=np.frombuffer(old,'<i2',offset=12).reshape(107,2,2,296)*struct.unpack('<f',old[8:12])[0]
bandp=lambda h:sum((np.abs(np.fft.rfft(x,N))**2)[(f>200)&(f<8000)].mean() for x in h)
KEEP,BAND,WB,NEAR,FROM,TO,END,FG=1,1,.4,1,0,3,.1,1.6 # 앞뒤 차이를 키우는 정도, 앞뒤 음 높이, 앞과 뒤에서 옆으로 벌어지는 정도
bump=lambda c,w:np.exp(-.5*(np.log2(np.maximum(f,1)/c)/w)**2)
FRONT=(2*bump(420,.45)+3.5*bump(4200,.5)-2*bump(1100,.4))/8.686;BACK=(3*bump(1150,.45)-4*bump(4200,.55)-1*bump(420,.4))/8.686 # 사람이 앞, 뒤로 느끼는 음 높이(Blauert)
def side(g): # 앞의 친구는 정면으로 모이고, 뒤의 친구는 오른쪽 어깨 너머로 벌어진다. 화면(app.js)의 자리도 이 길을 따른다
    s=.8;bk=np.log1p(np.exp(-g/s))*s;t=np.clip((g-FROM)/(TO-FROM),0,1);return 1.1-(1.1-END)*t*t*(3-2*t)+min(6,WB*max(0,bk-np.log(2)*s))
ramp=np.clip(np.log2(np.maximum(f,1)/1500),0,1)
def table(s): # 앞뒤 차이는 키우되, 자리마다의 크기는 키우기 전과 같게 둔다. 그래야 거리감이 어긋나지 않는다
    global KEEP,BAND
    T=shape(s);k,b=KEEP,BAND;KEEP,BAND=.25,0;Z=shape(s);KEEP,BAND=k,b;up=lambda p:10**(2.4*np.clip(.6*np.sinh((p-(P-1)/2)*STEP)/1.2,0,1)/20);return [[h*np.sqrt(bandp(z)/bandp(h))*up(p) for h,z in zip(r,q)] for p,(r,q) in enumerate(zip(T,Z))] # 앞의 친구는 숨소리가 없는 만큼 조금 크게
def shape(s):
    gz,els,L,D=R[s];M=(L+L[::-1])/2;d=L-M;L=M+d*(1+KEEP*ramp) # 앞과 뒤의 차이를 조금 키운다
    def ir(az,el,delay,n,gain=1,lp=None):
        i=np.clip(az/(gz[1]-gz[0]),0,len(gz)-1.001);j=np.clip(np.interp(el,els,np.arange(len(els))),0,len(els)-1.001);a,b=int(i),int(j);u,v=i-a,j-b
        mix=lambda X:(1-u)*((1-v)*X[a,b]+v*X[a,b+1])+u*((1-v)*X[a+1,b]+v*X[a+1,b+1]);m,t=mix(L),mix(D);o=np.zeros((2,n))
        for e in(0,1):
            k=np.fft.rfft(minph(np.exp(m[e]+EQ))*np.r_[np.ones(150),np.hanning(80)[40:],np.zeros(N-190)])*np.exp(-2j*np.pi*f/44100*(6+delay+(t if e==0 else 0)))
            if lp: k*=1/(1+1j*f/lp)
            o[e]=np.fft.irfft(k,N)[:n]*gain
        return o
    T=[];EQ=0*f
    for p in range(P):
        g=.6*np.sinh((p-(P-1)/2)*STEP);w=side(g);row=[];q0=np.clip(g/NEAR,-1,1)*BAND;EQ=FG*FRONT*max(0,q0)+BACK*max(0,-q0)
        for dx,y,n in((-.12,-.8,TF),(.12,-.8,TF),(0,0,TH)):
            x=w+dx;d=np.sqrt(x*x+y*y+g*g);d0=np.sqrt(w*w+y*y+g*g);az=np.degrees(np.arctan2(x,g));h=ir(az,np.degrees(np.arcsin(y/d)),0,n,d0/d)
            if y==0: q=np.sqrt(d*d+3.2**2);h=h+ir(az,-np.degrees(np.arcsin(3.2/q)),(q-d)/343*44100,n,.45*np.exp(-abs(g)/12)*d/q,3000) # 바닥에 튕긴 소리
            h[:,-24:]*=np.linspace(1,0,24);row.append(h)
        T.append(row)
    c=(P-1)//2;kf=np.sqrt(bandp(O[53,0])/((bandp(T[c][0])+bandp(T[c][1]))/2));kh=np.sqrt(bandp(O[53,1])/bandp(ir(90,0,0,TH)));kf*=10**(2.4/20);return [[r[0]*kf,r[1]*kf,r[2]*kh] for r in T]
def tail(): # 멀리서 흩어져 돌아오는 아주 옅은 울림. 두 귀가 서로 달라 소리가 머리 밖에 맺힌다
    r=np.random.default_rng(11);o=[]
    for e in(0,1):
        p=np.sort((np.arange(228)+r.random(228))*24.3+15*44.1).astype(int);a=r.choice([-1,1],228)*10**(-3*p/44100/.3);a/=np.sqrt((a**2).sum());o.append((p,a))
    return o
if __name__=='__main__':
    t=tail()
    for k,s in enumerate(['sadie', 'pp24', 'pp27', 'pp22', 'pp11'],1):
        T=table(s);v=np.concatenate([h.ravel() for r in T for h in r]);sc=np.abs(v).max()/32767
        b=struct.pack('<6i2f',0x32524145,P,TF,TH,len(t[0][0]),0,STEP,sc)+b''.join(np.stack([p,np.round(a*32767)],1).astype('<i2').tobytes() for p,a in t)+np.round(v/sc).astype('<i2').tobytes()
        open(F+f'friend/ears-{k}.bin','wb').write(b)
        q=lambda g:T[int(round(np.arcsinh(g/.6)/STEP+44))];B=lambda h,l,u:10*np.log10((np.abs(np.fft.rfft(h,N))**2)[(f>l)&(f<u)].mean())
        print(k,s,len(b),'최대',round(sc*32767,2),'|발 앞5-뒤5 (3-6k,6-10k)',*[round(B(q(5)[0][1],*z)-B(q(-5)[0][1],*z),1) for z in((3000,6000),(6000,10000))],'|옆 두귀차 발/머리',*[round(B(q(0)[i][1],1000,8000)-B(q(0)[i][0],1000,8000),1) for i in(0,2)],'|옛것 대비 뒤5 앞5',*[round(10*np.log10(bandp(q(g)[0])/bandp(O[int(round(np.arcsinh(g/.6)/.1+53)),0])),1) for g in(-5,5)])
