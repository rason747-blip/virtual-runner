# 받아쓰기로 발음을, 음높이·길이로 자연스러움을 대략 확인해 문장마다 가장 나은 녹음을 고른다
import faster_whisper,sys,re,json,numpy as np,soundfile as sf,librosa,glob
from faster_whisper import WhisperModel
from lines10 import ALL
d=sys.argv[1];takes=int(sys.argv[2]);w=WhisperModel('m/wh',device='cpu',compute_type='int8',cpu_threads=2)
W={'일':1,'이':2,'삼':3,'사':4,'오':5,'육':6,'칠':7,'팔':8,'구':9,'십':10}
def n(s):
    s=re.sub(r'[^가-힣0-9]','',s)
    s=re.sub(r'([일이삼사오육칠팔구]?)백(오십)?미터',lambda m:f"{(W[m[1]] if m[1] else 1)*100+(50 if m[2] else 0)}미터",s);s=s.replace('오십미터','50미터').replace('1킬로','일킬로')
    s=re.sub(r'(십|[일이삼사오육칠팔구])분',lambda m:f"{W[m[1]]}분",s)
    return re.sub(r'([이삼사오]?)십초',lambda m:f"{(W[m[1]] if m[1] else 1)*10}초",s)
def ed(a,b):
    p=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        q=[i]
        for j,y in enumerate(b,1):q.append(min(p[j]+1,q[-1]+1,p[j-1]+(x!=y)))
        p=q
    return p[-1]
R={}
def pitch(z):
    o=[]
    for a in range(0,len(z)-1024,512):
        q=z[a:a+1024]
        if (q**2).mean()<(z**2).mean()*.3:continue
        q=q-q.mean();c=np.correlate(q,q,'full')[1023:];lo,hi=35,220;k=lo+int(c[lo:hi].argmax())
        if c[k]>.45*c[0]:o.append(16000/k)
    return o or [0]
for k,i,t,_ in ALL:
    c=[]
    for v in range(takes):
        f=f'{d}/{k}{i}_{v}.wav';x,r=sf.read(f);y=librosa.resample(x.astype('float32'),orig_sr=r,target_sr=16000)
        z,_e=librosa.effects.trim(y,top_db=35);dur=len(z)/16000
        h=''.join(s.text for s in w.transcribe(y,language='ko',beam_size=3)[0]);e=ed(n(t),n(h))/len(n(t))
        f0=pitch(z);rate=len(n(t))/dur
        pen=max(0,rate-9)*.1+max(0,3-rate)*.3
        c.append((round(e+pen,3),v,round(e,2),round(dur,2),int(np.median(f0)),h.strip()))
    c.sort();R[f'{k}{i}']=c;b=c[0]
    if b[2]>.15 or b[3]>5:print(k,i,t,'|',b)
json.dump(R,open(d+'.json','w'),ensure_ascii=False)
B=[c[0] for c in R.values()];print('평균 오류',np.mean([b[2] for b in B]).round(3),'전체후보',np.mean([x[2] for c in R.values() for x in c]).round(3),'길이합',sum(b[3] for b in B),'음높이',np.percentile([b[4] for b in B],[5,50,95]))
