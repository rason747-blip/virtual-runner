# 잰 귀 울림을 크기(로그)와 두 귀 시간 차이로 나눠 둔다. [방위 5도][높이] 오른쪽이 +
import numpy as np,soundfile as sf,glob,re,os
from scipy.signal import resample_poly,butter,sosfiltfilt
N=1024;AZ=np.arange(0,181,5);EL=np.array([-60,-45,-30,-15,0]);lp=butter(4,1500,fs=44100,output='sos')
def minph(m):
    c=np.fft.irfft(np.log(m),N);w=np.zeros(N);w[0]=w[N//2]=1;w[1:N//2]=2;return np.fft.irfft(np.exp(np.fft.rfft(c*w)),N)
def an(h):
    M=np.maximum(np.abs(np.fft.rfft(h,N,axis=0)),1e-4);u=[np.repeat(sosfiltfilt(lp,np.pad(h[:,e],(200,200))),1) for e in (0,1)];c=np.correlate(np.interp(np.arange(0,len(u[0]),.1),np.arange(len(u[0])),u[0]),np.interp(np.arange(0,len(u[1]),.1),np.arange(len(u[1])),u[1]),'full')
    n=(len(c)+1)//2;k=np.arange(-450,451);return np.log(M),k[np.argmax(c[n-1-450:n+450])]/10 # +: 오른쪽이 먼저
def load(s):
    g={}
    if s=='sadie':
        for f in glob.glob('b/third_party/SADIE_hrtf_database/WAV/Subject_002/DFC/48K_24bit/*.wav'):
            a,e=map(int,re.findall(r'azi_(-?\d+)_ele_(-?\d+)_',f)[0])
            if e in(-60,-50,-40,-30,-20,-10,0) and a%5==0: g[((360-a)%360,e)]=f
        els=[-60,-50,-40,-30,-20,-10,0]
    else:
        for f in glob.glob(f'c/hrtf_base/IRCAM/IRC_{s}_C/*.wav'):
            a,e=map(int,re.findall(r'T(\d+)_P(\d+)',f)[0]);e=e-360 if e>180 else e
            if e<=0:g[((360-a)%360,e)]=f
        els=[-45,-30,-15,0]
    st=5 if s=='sadie' else 15;gz=np.arange(0,181,st);L=np.zeros((len(gz),len(els),2,N//2+1));D=np.zeros((len(gz),len(els)))
    for i,a in enumerate(gz):
        for j,e in enumerate(els):
            h,r=sf.read(g[(a,e)]);h=resample_poly(h,147,160,axis=0) if r==48000 else h;m,d=an(h);L[i,j]=m.T;D[i,j]=d
    return gz,np.array(els),L,D
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    ids=['sadie']+sorted(re.findall(r'IRC_(\d+)_C$',d)[0] for d in glob.glob('c/hrtf_base/IRCAM/IRC_*_C'))
    with ProcessPoolExecutor(4) as x: R=dict(zip(ids,x.map(load,ids)))
    np.save('all.npy',R,allow_pickle=True);f=np.fft.rfftfreq(N,1/44100);b=[(3000,5000),(5000,7000),(7000,9000),(9000,12000),(12000,16000)]
    B=lambda L:np.array([L[...,(f>=l)&(f<h)].mean(-1)*8.686 for l,h in b]).T
    for s in ids:
        if s not in R: continue
        gz,els,L,D=R[s];z=len(els)-1;at=lambda a:L[list(gz).index(a),z,1];df=B(at(30)-at(150))
        if s in('sadie','1008','1013','1022','1031','1032','1048','1053'): print(s,'시간차 90도 %.0f us'%(D[list(gz).index(90),z]/.0441),'세기차 90도 %.1f dB'%((L[list(gz).index(90),z,1]-L[list(gz).index(90),z,0])[(f>1000)&(f<8000)].mean()*8.686),'앞-뒤 차이(dB)',df.round(1))
