import sys,numpy as np;sys.path.insert(0,'big')
from steps import load,R
from scipy.signal import butter,sosfiltfilt
def segs(k,hp=250,thr=.12,mn=.18,gap=.05,rng=None):
    x=load(f'big/br/{k}.bin');x=x[int(rng[0]*R):int(rng[1]*R)] if rng else x;y=sosfiltfilt(butter(2,[hp,8000],'band',fs=R,output='sos'),x);w=int(.05*R);e=np.sqrt(np.convolve(y**2,np.hanning(w)/w*2,'same'))[::44];dt=44/R
    from scipy.ndimage import maximum_filter1d,minimum_filter1d
    loc=maximum_filter1d(e,int(1.6/dt));on=e>np.maximum(thr*loc,.03*e.max());o=[];a=None
    # 이어진 숨은 골에서 나눈다
    from scipy.signal import argrelmin
    m=set(int(i) for i in argrelmin(e,order=int(.1/dt))[0] if e[i]<.45*max(e[max(0,i-int(.3/dt)):i+1].max(),1e-9) and e[i]<.6*e[i:i+int(.3/dt)].max())
    for i,v in enumerate(list(on)+[False]):
        if v and a is None:a=i
        elif a is not None and (not v or i in m):
            if (i-a)*dt>=mn:o.append((a*dt,i*dt))
            a=i if v else None
    F=np.fft.rfftfreq(32768,1/R);r=[]
    for a,b in o:
        z=y[int(a*R):int(b*R)];S=np.abs(np.fft.rfft(z,32768))**2;r.append((round(a,2),round(b-a,2),round(20*np.log10(np.sqrt((z**2).mean()))),round((S*F).sum()/S.sum())))
    return x,r
if __name__=='__main__':
    for a in sys.argv[1:]:
        print('\n',a);print(*[f'{t}/{d}s/{l}dB/{c}Hz' for t,d,l,c in segs(a)[1]][:44])
