# 멘트를 0.15초씩 나눠 고함이 끝까지 이어지는지: 뒤쪽 60%에서 높이가 400 Hz 아래로 가라앉은 비율, 가장 차분한 0.5초의 높이
import sys,json,subprocess,glob,os;sys.path.insert(0,'sh');import numpy as np,soundfile as sf
def track(x,sr=24000):
    x=np.asarray(x,'f8');n=1024;h=240;W=x[np.arange(n)+h*np.arange((len(x)-n)//h+1)[:,None]]*np.hanning(n);E=(W**2).sum(1);P=np.fft.irfft(np.abs(np.fft.rfft(W,4096))**2)[:,:240];w=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(n),4096))**2)[:240];P=P/(P[:,:1]+1e-12)/(w/w[0]);out=np.zeros(len(W));on=np.where(E>E.max()*.01)[0]
    for i in on:
        k=P[i,32:215];j=int(np.argmax(k>k.max()*.9))
        while j+1<len(k) and k[j+1]>k[j]:j+=1
        if k[j]>.5:out[i]=sr/(j+32)
    S=np.abs(np.fft.rfft(W,2048))**2;q=np.fft.rfftfreq(2048,1/sr);T=10*np.log10((S[:,(q>1000)&(q<4500)].sum(1)+1e-9)/(S[:,(q>80)&(q<1000)].sum(1)+1e-9));return out[on[0]:on[-1]+1],T[on[0]:on[-1]+1]
def calm(x):
    f,T=track(x);n=len(f);a=f[int(n*.4):int(n*.93)];t=T[int(n*.4):int(n*.93)];v=a>0;low=[np.median(b[b>0]) for i in range(0,max(1,len(a)-50),5) for b in[a[i:i+50]] if (b>0).sum()>20]
    return [round(float(z),2) for z in((a[v]<400).mean() if v.any() else 1,min(low) if low else 0,np.median(a[v]) if v.any() else 0,np.median(t[v]) if v.any() else -20)]
if __name__=='__main__':
    F='/home/user/runner-next/friend/';J=json.load(open(F+'shout.json'))
    for v in'mf':
        y=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',F+f'shout-{v}.mp3','-ac','1','-ar','24000','-f','f32le','-'],capture_output=True).stdout,'f4');R=[(k+str(i),*calm(y[int(a*24000):int((a+l)*24000)])) for k,z in J[v].items() for i,(a,l) in enumerate(z)]
        print(v,'가운데',np.median([r[1:] for r in R],0))
        if v=='f':[print(*r) for r in sorted(R,key=lambda r:-r[1]) if r[1]>.2 or r[2]<430]
