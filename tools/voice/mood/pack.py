# 고른 녹음을 묶는다. 그대로 두는 문장은 mp3 를 다시 줄이지 않고 원본 녹음을 찾아 쓴다. 크기는 감정에 맞춘다
import json,sys,glob,re,librosa,numpy as np,soundfile as sf
sys.path.insert(0,'vo');sys.argv=['x','fm'];from pick import *
src=open('pack.py').read();src=src[src.index('def trim'):src.index("J={'lines'")];O='vo/out/';R=24000;exec(src)
DB={'shout':0};DB.update({g:v[2] for g,v in MOOD.items()});miss=[]
def orig(V,k,seg):
    b=k.replace('sh-','');c=[]
    for f in glob.glob(f'{"f" if V=="f" else "m"}*/{b}_*.wav')+(glob.glob(f'mm/{b}_*.wav') if V=='m' else []):
        if f.startswith('m/'):continue
        y=loud(trim(sf.read(f)[0]))
        if abs(len(y)-len(seg))<400:
            n=8192;a=seg[len(seg)//3:][:n];z=y[max(0,len(seg)//3-1500):][:n+3000]
            q=np.correlate(z,a,'valid')/(np.linalg.norm(a)*np.linalg.norm(z[:n])+1e-9);c.append((float(q.max()),f))
    c=max(c,default=(0,''));return c[1] if c[0]>.9 else None
rep={}
def carry(x): # 외침: 목청을 돋우면 1 kHz 위가 살아난다. 음색은 그대로 두고 그만큼만 +3.5 dB
    X=np.fft.rfft(x);q=np.fft.rfftfreq(len(x),1/R);return np.fft.irfft(X*10**(3.5/20/(1+(1100/np.maximum(q,1))**3)),len(x))
for V in'fm':
    L,C=table(V);T={};n={'old':0,'orig':0}
    for k in L:
        b=best(C,k);rep[V+k]=(b,next(c for c in C[k] if c[1]=='old'));x=sf.read(f'n{V}/{k}_{b[1]}.wav')[0]
        if b[1]=='old':
            n['old']+=1;f=orig(V,k,x)
            if f:x=trim(sf.read(f)[0]);n['orig']+=1
            else:miss.append(V+k)
        else:x=trim(x if L[k][1]!='shout' else carry(x))
        T[k]=loud(x,.11*10**(DB[L[k][1]]/20))
    print(V,n)
    for name,file,pre in(('sounds',V,''),('lead','lead-'+V,''),('shout','shout-'+V,'sh-')):
        if V=='f' and name=='shout':continue
        p=O+name+'.json';J=json.load(open(p if (V=='m' and name!='shout') else F+name+'.json'));K=[(k,i) for k,v in J['lines'].items() for i in range(len(v))]
        pos=sprite([T[f'{pre}{k}{i}'] for k,i in K],file+'.mp3');J[V]={k:[] for k in J['lines']}
        for (k,i),q in zip(K,pos):J[V][k].append(q)
        json.dump(J,open(p,'w'),ensure_ascii=False,separators=(',',':'))
json.dump(rep,open('vo/rep.json','w'),ensure_ascii=False);print('원본 못 찾음',len(miss),miss[:12])
