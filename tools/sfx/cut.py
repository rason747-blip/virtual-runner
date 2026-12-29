# 발소리와 숨소리를 만든다. 재료는 모두 CC0 녹음(freesound.org). FSD50K 에 실린 파일을 snd/ 에 둔다
#   발소리 257697, 257700 (vmgraw, 콘크리트 위 달리기), 319224 (worthahep88, 테니스화로 흙 위 달리기)  여성 숨 18631 (Walter_Odington)  남성 숨 202271 (dragdark, 언덕을 달려 내려온 뒤의 날숨), 345459 (Artmasterrich, 들숨)
# 쓰는 법: python cut.py <snd 폴더> <출력 폴더>
import sys,os,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfilt,sosfiltfilt,find_peaks
from scipy.ndimage import gaussian_filter1d
S,O=sys.argv[1:3];os.makedirs(O,exist_ok=True);R=44100;N=int(.26*R);rng=np.random.default_rng(7);F=np.fft.rfftfreq(2*N,1/R)
def fade(x,a=.003,b=.06):
    n,m=int(a*R),int(b*R);x=x.copy();x[:n]*=np.linspace(0,1,n);x[-m:]*=np.linspace(1,0,m)**2;return x
env=lambda x,w=.02:np.sqrt(np.convolve(x**2,np.ones(int(w*R))/int(w*R),'same'));rms=lambda x:np.sqrt((x**2).mean())
def read(k):
    x,r=sf.read(f'{S}/{k}.wav');assert r==R;return x.mean(1) if x.ndim>1 else x
# 발소리: 러닝화로 트랙을 밟는 소리. 마른 바닥을 달린 녹음에서 디딤을, 흙 위를 달린 녹음에서 밑창이 쓸리는 결을 얻어 합친다
def hits(k,lo,hi,dist,least): # 디딤이 시작되는 자리
    x=read(k);z=sosfilt(butter(3,[lo,hi],'band',fs=R,output='sos'),x);e=env(z,.01);p,_=find_peaks(e,height=least*np.percentile(e,99.5),distance=int(dist*R));o=[]
    for q in p:
        s=q
        while s>0 and e[s]>.12*e[q] and q-s<.04*R:s-=1
        if s>.02*R and s+N<len(x):o.append((s,x[s-int(.006*R):s-int(.006*R)+N]))
    return o
hp=lambda x,f,o=2:sosfiltfilt(butter(o,f,'high',fs=R,output='sos'),x);lowp=lambda x,f,o=2:sosfiltfilt(butter(o,f,'low',fs=R,output='sos'),x);t=np.arange(N)/R
land=[y for k in('257700','257697') for _,y in hits(k,60,500,.24,.3)]
grit=[y for _,y in hits('319224',300,5000,.25,.35)]
def soft(y): # 딱 하는 첫머리를 둥글게 하고, 늦게 남는 울림을 빨리 가라앉힌다
    y=hp(y,45);h=hp(y,1200);l=y-h;return l*np.exp(-np.maximum(0,t-.05)/.03)+h*np.clip((t-.004)/.009,0,1)*np.exp(-np.maximum(0,t-.03)/.022)
def rub(y): # 밑창이 바닥 알갱이를 누르며 쓸리는 결
    y=hp(y,700);e=env(y,.012);y=y/np.maximum(e,.15*e.max());return y*np.clip((t-.003)/.012,0,1)*np.exp(-np.maximum(0,t-.02)/.034)
SB=[(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,7000),(7000,12000)];SD=[-9.5,-6,-7,-8,-9,-9,-12,-17] # 대역마다 차지하는 몫(dB). 구두처럼 1~2 kHz 가 튀지 않고 고르게 퍼진다
print('디딤',len(land),'결',len(grit));land=[l/rms(l) for l in map(soft,land)];grit=[g/rms(g) for g in map(rub,grit)];gi=rng.permutation(len(grit));li=rng.permutation(len(land));out=[]
for i in range(30):
    l=land[li[i%len(li)]];g=grit[gi[i%len(gi)]]
    if i>=len(li):l=np.interp(np.arange(N)*rng.uniform(.93,1.07),np.arange(N),l)
    out.append(l+rng.uniform(.45,.75)*g)
wa=lambda y:rms(np.fft.irfft(np.fft.rfft(y,2*N)*AW)[:N]);f2=np.maximum(F,1)**2;AW=1.2589*12194**2*f2**2/((f2+20.6**2)*np.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2))
for _ in range(5):
    P=np.mean([np.abs(np.fft.rfft(y,2*N))**2/(y**2).sum() for y in out],0);h=np.array([10*np.log10(P[(F>=a)&(F<b)].sum()) for a,b in SB]);g=np.array(SD)-h;g-=np.median(g);g=np.interp(np.log(np.maximum(F,20)),[np.log((a*b)**.5) for a,b in SB],np.clip(g,-10,10))
    out=[fade(np.fft.irfft(np.fft.rfft(y,2*N)*10**(g/20))[:N],.002,.08) for y in out];out=[y/wa(y)*.103 for y in out] # 귀에 들리는 크기(A 가중)를 고르게
out=[np.tanh(y/.8)*.8 for y in out]
print('발소리',len(out),'최고',round(max(np.abs(y).max() for y in out),2),'들리는 크기',round(np.mean([wa(y) for y in out]),3))
for i,y in enumerate(out):sf.write(f'{O}/step{i:02d}.wav',y,R)
BAND=[90,180,375,750,1450,2800,5300,9000];TONE={('w','in'):[-24,-10,-6,-5,0,-5,-10,-30],('w','out'):[-20,-13,-6,-1,0,-8,-13,-30],('m','in'):[-24,-13,-7,-2,0,-6,-12,-30],('m','out'):[-15,-8,-7,0,-3,-11,-18,-34]}
def bright(X,db): # 여러 숨의 평균 밝기를 바라는 값에 맞춘다. 숨마다의 차이는 그대로 남는다
    M=32768;f=np.fft.rfftfreq(M,1/R);P=np.mean([np.abs(np.fft.rfft(x,M))**2 for x in X],0);have=np.array([10*np.log10(P[(f>=b/1.4)&(f<b*1.4)].mean()) for b in BAND]);g=np.array(db)-have;g-=np.median(g);g=np.interp(np.log(np.maximum(f,20)),np.log(BAND),np.clip(g,-12,13))
    X=[np.fft.irfft(np.fft.rfft(x,M)*10**(g/20),M)[:len(x)] for x in X];return [fade(x,.04,.14)/rms(x) for x in X]
rng=np.random.default_rng(7)
def ring(x,k,w): # 작은 부분을 조금 들어 올려 숨의 끝을 살린다
    e=env(x,w);g=np.minimum((e/e.max()+1e-4)**-k,4);return x*g
def breaths(k,tag,hp,level):
    # 숨 하나하나의 자리는 소리 크기로 찾는다. seg 는 들숨과 날숨을 눈으로 확인해 나눈 대강의 자리
    x=sosfiltfilt(butter(2,[hp,9000],'band',fs=R,output='sos'),read(k))
    for t,seg in SEG[k].items():
        X=[]
        for a,b in seg:
            y=x[int(a*R):int(b*R)];e=env(y,.04);w=np.flatnonzero(e>LOW[k]*e.max());y=y[w[0]:w[-1]+1];y=resample_poly(y,115,100) if (k,t)==('18631','out') else y;y=y[:int(.6*R)];y=fade(ring(y,LIFT[k,t],.05),.04,.14);X.append(y/rms(y))
        X=bright(X,TONE[tag,t]);k0=len(X);pr=[(a,b) for a in range(k0) for b in range(k0) if a!=b];rng.shuffle(pr)
        for a,b in pr: # 같은 사람의 숨에서 앞부분과 뒷부분을 바꿔 이어 가짓수를 늘린다
            if len(X)>=9:break
            u,v=X[a],X[b];n=min(len(u),len(v));m=int(n*rng.uniform(.35,.55));w=1/(1+np.exp(-(np.arange(n)-m)/(.03*R)));g=np.clip(env(u[:n],.05)[m]/max(env(v[:n],.05)[m],1e-4),.5,2);z=u[:n]*np.sqrt(1-w)+g*v[:n]*np.sqrt(w)
            lo=sosfilt(butter(1,1800,fs=R,output='sos'),z);z=fade(lo+(z-lo)*rng.uniform(.8,1.15),.04,.14);X.append(z/rms(z))
        for i,y in enumerate(X):
            y=y*level[t];y=np.tanh(y/.75)*.75;sf.write(f'{O}/{tag}_{t}{i}.wav',y,R)
        print(tag,t,'진짜',k0,'모두',len(X),'길이',[round(len(y)/R,2) for y in X])
LOW={'18631':.05,'202271':.12,'345459':.1};LIFT={('18631','in'):0,('18631','out'):1,('345459','in'):0,('202271','out'):.45}
SEG={'18631':{'in':[(.85,1.5),(2.2,2.85),(3.5,4.07),(4.68,5.18),(6.68,7.1)],'out':[(1.5,2.25),(2.85,3.5),(4.05,4.65),(5.17,5.75),(6.17,6.67)]},
     '202271':{'out':[(.58,1.3),(2.1,2.85),(3.82,4.6),(5.2,5.95),(7.74,8.42),(8.98,9.55)]},
     '345459':{'in':[(.08,.8),(2.15,3.0),(4.75,5.7),(7.25,8.1)]}}
L=dict(np.load(sys.argv[3])) if len(sys.argv)>3 else {'fin':.13,'fout':.13,'min':.13,'mout':.13}
breaths('18631','w',250,{'in':float(L['fin']),'out':float(L['fout'])});breaths('202271','m',220,{'out':float(L['mout'])});breaths('345459','m',150,{'in':float(L['min'])})
