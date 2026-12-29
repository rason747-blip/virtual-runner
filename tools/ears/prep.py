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
    st=5;gz=np.arange(0,181,st);L=np.zeros((len(gz),len(els),2,N//2+1));D=np.zeros((len(gz),len(els)))
    for i,a in enumerate(gz):
        for j,e in enumerate(els):
            h,r=sf.read(g[(a,e)]);h=resample_poly(h,147,160,axis=0) if r==48000 else h;m,d=an(h);L[i,j]=m.T;D[i,j]=d
    return gz,np.array(els),L,D
if __name__=='__main__':
    np.save('all.npy',{'sadie':load('sadie')},allow_pickle=True)
