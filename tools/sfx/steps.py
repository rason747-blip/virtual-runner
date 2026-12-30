# 쉬지 않고 달린 녹음을 걸음마다 자르되 순서를 그대로 둔다. 음색은 손대지 않는다
import sys,numpy as np,soundfile as sf,librosa,json
from scipy.signal import butter,sosfiltfilt,find_peaks
R=44100
def load(f):
    try:x,r=sf.read(f,always_2d=True);x=x.mean(1)
    except Exception:x,r=librosa.load(f,sr=None)
    return x if r==R else librosa.resample(x.astype('f8'),orig_sr=r,target_sr=R)
def steps(k,lo=.30,hi=.45,want=.37,pre=.03,L=.40):
    x=sosfiltfilt(butter(2,40,'high',fs=R,output='sos'),load(f'big/feet/{k}.bin'));y=sosfiltfilt(butter(2,[90,5000],'band',fs=R,output='sos'),x);w=int(.012*R);e=np.sqrt(np.convolve(y**2,np.ones(w)/w,'same'))[::22];dt=22/R
    p,_=find_peaks(e,height=.12*np.percentile(e,99),distance=int(.27/dt));runs=[];c=[p[0]]
    for a,b in zip(p[:-1],p[1:]):
        if lo<(b-a)*dt<hi:c.append(b)
        else:runs.append(c);c=[b]
    runs.append(c);runs=[c for c in runs if len(c)>=6];o=[]
    for c in runs:
        pk=20*np.log10(e[c]);g=np.median(pk)
        r=[]
        for q,d in zip(c,pk):
            a=q
            while a>0 and e[a]>.1*e[q] and (q-a)*dt<.05:a-=1
            s=int(a*22-.012*R);z=x[max(0,s):s+int(L*R)]
            if len(z)==int(L*R):r.append((z,d))
            else:r.append(None)
        o.append([z for z in r if z])
    return o
if __name__=='__main__':
    for k in sys.argv[1:]:
        o=steps(k);print(k,[len(c) for c in o],'크기차',[round(float(np.std([d for _,d in c])),1) for c in o])
        for c in o[:4]:
            z=np.array([a/np.abs(a).max() for a,_ in c]);E=np.sqrt(np.apply_along_axis(lambda v:np.convolve(v**2,np.ones(88)/88,'same'),1,z)).mean(0)[::44];E/=E.max();i=E.argmax();rise=(i-np.argmax(E>.2));print('   오름',rise,'ms  -10dB 까지',int(np.argmax(E[i:]<.316)),'ms  -20dB',int(np.argmax(E[i:]<.1)),'파고',round(float(np.median(np.abs(z).max(1)/np.sqrt((z[:,:int(.12*R)]**2).mean(1)))),1))
