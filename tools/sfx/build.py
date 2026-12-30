# 진짜 녹음에서 발소리와 숨을 순서대로 잘라 담는다. 겹치기, 필터로 깎기, 만들어 넣은 소리는 쓰지 않는다
import sys,json,numpy as np,soundfile as sf;sys.path.insert(0,'big')
from steps import steps,load,R
from breath import segs
from scipy.signal import butter,sosfiltfilt
O='big/fin';sys_n=lambda f:f
def A(x):
    F=np.fft.rfftfreq(len(x),1/R);f=np.maximum(F,1)**2;w=1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2));return float(np.sqrt((np.fft.irfft(np.fft.rfft(x)*w,len(x))**2).mean()))
def K(x): # 귀에 들리는 크기(방송 규격 K 가중)
    F=np.maximum(np.fft.rfftfreq(len(x),1/R),1);w=1/np.sqrt(1+(60/F)**4)*np.sqrt((1+(F/1300)**2*2.51)/(1+(F/1300)**2)) ;return float(np.sqrt((np.fft.irfft(np.fft.rfft(x)*w,len(x))**2).mean()))
def fade(z,a,b):
    z=z.copy();n,m=int(a*R),int(b*R);z[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2;z[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;return z
out={'step':[],'step2':[],'breath':{}}
def lim(z): # 아주 센 디딤의 첫머리만 천천히 눌러 준다. 파형을 자르지 않아 음색이 그대로다
    from scipy.ndimage import maximum_filter1d
    e=maximum_filter1d(np.abs(z),int(.006*R));w=int(.004*R);e=np.convolve(np.pad(e,w,mode='edge'),np.hanning(2*w+1)/w,'valid');return z*np.where(e>.22,(e/.22)**-.45,1)
def feet(k,runs,name,level,n):
    for c in runs:
        C=steps(k)[c];C=C[:len(C)//2*2]
        for z,_ in C:out[name].append(fade(z,.006,.12))
    Z=out[name]=out[name][:n];Z=out[name]=[sosfiltfilt(butter(2,55,'high',fs=R,output='sos'),z) for z in Z];a=np.array([K(z[:int(.26*R)]) for z in Z]);m=np.median(a) # 걸음마다의 세기 차이는 살리되 너무 튀는 것만 다독인다
    g=[level/m*(v/m)**-.2 for v in a];out[name]=[lim(z*q) for z,q in zip(Z,g)];Z=out[name];print(name,len(Z),'세기 차이',round(float(np.std(20*np.log10([A(z[:int(.26*R)]) for z in out[name]]))),1),'dB 최고',round(max(np.abs(z).max() for z in out[name]),2))
import librosa;F0='/home/user/virtual-runner/friend/';import subprocess
so,_=librosa.load(F0+'sfx.mp3',sr=R);J=json.load(open(F0+'sounds.json'));t=np.arange(int(.26*R))/R;f=112;k=np.log(46/f)/.08;ph=np.where(t<.08,f*(np.exp(k*np.minimum(t,.08))-1)/k,(46-f)/k+46*(t-.08));th=.5*np.exp(-t/.0118)*np.sin(2*np.pi*ph)
old=np.median([K(1.5*so[int(a*R):int(a*R)+len(t)]+th) for a,l in J['step']]);print('예전 크기',round(old,3))
feet(519976,(0,1),'step',old/1.5*10**(-2.5/20),112);feet(103965,(0,),'step2',old/1.5*10**(-2.5/20),76)
def pairs(k,hp,span,v,easyspan):
    x,S=segs(k);y=sosfiltfilt(butter(2,hp,'high',fs=R,output='sos'),x);P=[(p,q) for p,q in zip(S[:-1],S[1:]) if span[0]<=p[0]<span[1] and p[2]>q[2]+1.5 and p[1]>.3 and q[1]>.28 and q[0]-p[0]-p[1]<.6]
    P=[(p,q) for p,q in P if .28<p[1]<.95];H=sorted(P,key=lambda z:-z[0][2]);n=min(10,len(P)//2);hard=sorted(H[:n]);easy=sorted(H[n:])[:12] if not easyspan else sorted([z for z in P if easyspan[0]<=z[0][0]<easyspan[1]])[:12]
    m=min(len(hard),len(easy));B={'out':[],'in':[]}
    for P,L in((easy[:m],.066),(hard[:m],.1)):
        cut=lambda s:fade(y[max(0,int((s[0]-.05)*R)):int((s[0]+min(s[1],.68)+.10)*R)],.045,.14)
        o=[cut(p) for p,_ in P];i=[cut(q) for _,q in P];mo=np.median([A(z) for z in o]);mi=np.median([A(z) for z in i])
        fix=lambda z,m,L:z*L/m*(A(z)/m)**-.5
        B['out']+=[fix(z,mo,L) for z in o];B['in']+=[fix(z,mi,L*.8) for z in i];print(v,'짝',len(P),'날숨',[(round(p[0]),round(p[1],2)) for p,_ in P],'들숨',[round(q[1],2) for _,q in P])
    print('  최고',round(max(np.abs(z).max() for z in B['out']+B['in']),2));out['breath'][v]=B
pairs(190009,120,(0,33),'f',None);pairs(25456,90,(13,82),'m',(37,82))
import pickle;pickle.dump(out,open(O+'/clips.pkl','wb'))
