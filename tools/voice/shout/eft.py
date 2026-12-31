# 목청 세기: 첫 배음보다 위 배음이 얼마나 센지, 위아래 비율, 높이
import numpy as np
def feat(x,sr=24000):
    x=np.asarray(x,'f8');n=1024;h=240;W=x[np.arange(n)+h*np.arange((len(x)-n)//h+1)[:,None]]*np.hanning(n);E=(W**2).sum(1);W=W[E>E.max()*.03];S=np.abs(np.fft.rfft(W,4096))**2;P=np.fft.irfft(S)[:,:240];w=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(n),4096))**2)[:240];P=P/P[:,:1]/(w/w[0]);q=np.fft.rfftfreq(4096,1/sr);A=[]
    for s,p in zip(S,P):
        k=p[32:215];j=int(np.argmax(k>k.max()*.9));
        while j+1<len(k) and k[j+1]>k[j]:j+=1
        if k[j]<.5:continue
        f=sr/(j+32);b=lambda lo,hi:s[(q>=lo)&(q<hi)].sum()+1e-12;A.append((10*np.log10(b(1000,4500)/b(f*.7,f*1.4)),10*np.log10(b(1000,4500)/b(80,1000)),f))
    if len(A)<5:return [0,0,0,0,0]
    A=np.array(A);p=A[:,2];return [round(float(z),1) for z in(np.median(A[:,0]),np.median(A[:,1]),np.median(p),np.percentile(p,90),len(A)/len(W))]
