# 숨소리를 친구 목소리와 한 사람처럼 만든다. 재료는 CC0 녹음: 여성 18631 (Walter_Odington), 남성은 cut.py 가 만든 m_in*, m_out*
#   1) 목소리의 열린 모음에서 울림 자리(입과 목 모양)를 재서 숨에 입힌다
#   2) 편한 숨(a)과 조금 찬 숨(b)을 따로 만든다. 목소리가 멀쩡한데 숨만 헐떡이지 않게 한다
# 쓰는 법: python breath.py <snd 폴더> <friend 폴더> <cut.py 출력 폴더> <출력 폴더>
import sys,os,glob,numpy as np,soundfile as sf,librosa
from scipy.signal import butter,sosfiltfilt,lfilter
from scipy.ndimage import gaussian_filter1d
S,V,C,O=sys.argv[1:5];os.makedirs(O,exist_ok=True);R=44100;M=65536;f=np.fft.rfftfreq(M,1/R);rng=np.random.default_rng(11)
SEG={'in':[(.85,1.5),(2.2,2.85),(3.5,4.07),(4.68,5.18),(6.68,7.1)],'out':[(1.5,2.25),(2.85,3.5),(4.05,4.65),(5.17,5.75),(6.17,6.67)]}
HZ=[90,200,400,800,1400,2200,3300,4500,6500,9000,14000];TONE={'in':[-50,-34,-20,-9,-2,0,0,-3,-10,-19,-40],'out':[-50,-30,-15,-6,0,-1,-3,-7,-14,-24,-44]} # 여성 숨의 바탕 밝기(dB). 목이 짧아 높은 데가 산다
LEN={'a':{'in':(.36,.46),'out':(.42,.54)},'b':{'in':(.34,.44),'out':(.44,.56)}} # 초
LOUD={'a':{'in':.066,'out':.068},'b':{'in':.1,'out':.1}} # 귀에 들리는 크기(A 가중)
env=lambda x,w:np.sqrt(np.convolve(x**2,np.ones(int(w*R))/int(w*R),'same'));rms=lambda x:np.sqrt((x**2).mean())
AW=(lambda g:1.2589*12194**2*g**2/((g+20.6**2)*np.sqrt((g+107.7**2)*(g+737.9**2))*(g+12194**2)))(np.maximum(f,1)**2);wa=lambda y:rms(np.fft.irfft(np.fft.rfft(y,M)*AW)[:len(y)])
def mouth(v): # 울림 모양(dB). 넓은 기울기는 빼고 봉우리만 남긴다
    r=24000;x,_=librosa.load(f'{V}/{v}.mp3',sr=r,duration=70);n,h=720,360;pw=librosa.feature.rms(y=x,frame_length=n,hop_length=h,center=False)[0];z=librosa.feature.zero_crossing_rate(x,frame_length=n,hop_length=h,center=False)[0];E=[]
    for i in np.flatnonzero((pw>np.percentile(pw,60))&(z<.12)):
        a=librosa.lpc(lfilter([1,-.97],1,x[i*h:i*h+n])*np.hamming(n)+1e-9*rng.normal(size=n),order=26);q=np.roots(a);q=q[q.imag>0];p=np.sort((np.angle(q)*r/2/np.pi)[(-np.log(np.abs(q))*r/np.pi<500)]);p=p[p>250]
        if len(p)>2 and p[0]>(560 if v=='m' else 650) and 1050<p[1]<2000:e=-20*np.log10(np.abs(np.fft.rfft(a,2048)));E.append(e-e.mean())
    e=np.median(E,0);g=np.linspace(0,r/2,1025);e=e-gaussian_filter1d(e,95,mode='nearest');return np.interp(f,g,e*np.clip((9000-g)/3000,0,1),right=0)
def curve(X):P=np.mean([np.abs(np.fft.rfft(x,M))**2/(x**2).sum() for x in X],0);return 10*np.log10(gaussian_filter1d(P,60)+1e-14)
def bend(x,g):return np.fft.irfft(np.fft.rfft(x,M)*10**(g/20))[:len(x)]
def form(k,t,n): # 숨 하나가 커졌다 잦아드는 모양. 편한 숨은 둥글게 스미고, 찬 숨은 조금 빨리 나온다
    u=np.linspace(0,1,n);p=(.45 if k=='a' else .3) if t=='out' else (.6 if k=='a' else .52);p+=rng.uniform(-.05,.05);e=np.where(u<p,np.sin(np.pi/2*np.minimum(u/p,1))**(1.7 if k=='a' else 1.3),np.cos(np.pi/2*np.clip((u-p)/(1-p),0,1))**(1.5 if k=='a' else 1.25));return e
read=lambda p:(lambda x:x.mean(1) if x.ndim>1 else x)(sf.read(p)[0])
def save(tag,t,q,Y):
    for i,y in enumerate(Y):p=int(.012*R);y=y*form(q,t,len(y));y[:p]*=np.linspace(0,1,p);y[-p:]*=np.linspace(1,0,p);y*=LOUD[q][t]*rng.uniform(.9,1.1)/wa(y);sf.write(f'{O}/{tag}_{t}_{q}{i}.wav',np.tanh(y/.75)*.75,R)
    print(tag,t,q,len(Y),'길이',round(float(np.mean([len(y) for y in Y]))/R,2))
size=lambda q,t:int(rng.uniform(*LEN[q][t])*R)
U=mouth('f');x=sosfiltfilt(butter(2,[200,12000],'band',fs=R,output='sos'),read(f'{S}/18631.wav'))
for t in('in','out'): # 여성: 원래 녹음의 결에 목소리의 울림을 거의 다 입힌다
    A=[]
    for a,b in SEG[t]:y=x[int(a*R):int(b*R)];e=env(y,.04);w=np.flatnonzero(e>.12*e.max());A.append(y[w[0]:w[-1]+1])
    want=np.interp(np.log(np.maximum(f,20)),np.log(HZ),TONE[t])+np.clip(U,-9,9)*.9*(1 if t=='out' else .8);w=(f>300)&(f<5000)
    for q in'ab':
        Y=[]
        for i in range(8):
            n=size(q,t);y=A[i%len(A)];k=rng.integers(0,max(1,len(y)-n+1));y=y[k:k+n]
            if len(y)<n:z=A[(i+1+i//len(A))%len(A)];c=min(int(.09*R),len(y)//3);u=np.linspace(0,1,c);z=z*rms(y[-c:])/rms(z[:c]);y=np.concatenate([y[:-c],y[-c:]*np.sqrt(1-u)+z[:c]*np.sqrt(u),z[c:]])[:n] # 모자라면 같은 사람의 다른 숨을 잇는다
            Y.append(y)
        for lim in(16,12):g=want-curve(Y);g-=np.median(g[w]);Y=[bend(y,np.clip(g,-40,lim)) for y in Y]
        save('w',t,q,Y)
U=mouth('m')
for t in('in','out'): # 남성: 예전 숨에 울림을 절반만 입힌다
    for q in'ab':save('m',t,q,[bend(y,np.clip(U,-9,9)*.45)[:size(q,t)] for y in map(read,sorted(glob.glob(f'{C}/m_{t}*.wav'))[:8])])
