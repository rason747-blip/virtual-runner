# 녹음마다: 받아쓰기 오류, 같은 사람 점수, 높이(반음), 빠르기, 밝기
import sys,re,json,os,glob,gc,numpy as np,soundfile as sf,librosa,torch,torch.nn.functional as Fn
sys.path.insert(0,'vo');from mood import *
from faster_whisper import WhisperModel
from qwen_tts import Qwen3TTSModel
from qwen_tts.core.models.modeling_qwen3_tts import mel_spectrogram as MS
d,V=sys.argv[1],sys.argv[2];torch.set_num_threads(4);out=f'vo/s_{d}.json';R=json.load(open(out)) if os.path.exists(out) else {}
w=WhisperModel('m/wh',device='cpu',compute_type='int8',cpu_threads=4);m=Qwen3TTSModel.from_pretrained('m/base',device_map='cpu',dtype=torch.bfloat16).model;m.talker=None;gc.collect();m.speaker_encoder.float()
D='영일이삼사오육칠팔구';Nn=['','한','두','세','네','다섯','여섯','일곱','여덟','아홉','열']
def sino(n):
    s='';
    for u,c in((1000,'천'),(100,'백'),(10,'십')):
        q=n//u;n%=u
        if q:s+=('' if q==1 else D[q])+c
    return s+(D[n] if n else '') or '영'
def norm(s):
    s=s.replace(',','');s=re.sub(r'(\d+)\s*번',lambda k:(Nn[int(k[1])] if int(k[1])<11 else sino(int(k[1])))+'번',s);s=s.replace('km','킬로').replace('킬로미터','킬로').replace('m','미터');s=re.sub(r'\d+',lambda k:sino(int(k[0])%10000),s);return re.sub('[^가-힣]','',s)
def ed(a,b):
    p=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        q=[i]
        for j,y in enumerate(b,1):q.append(min(p[j]+1,q[-1]+1,p[j-1]+(x!=y)))
        p=q
    return p[-1]
def emb(x):
    y=np.concatenate([x]*max(1,int(np.ceil(1.6*24000/len(x))))).astype('float32')
    with torch.no_grad():return Fn.normalize(m.speaker_encoder(MS(torch.from_numpy(y).unsqueeze(0),n_fft=1024,num_mels=128,sampling_rate=24000,hop_size=256,win_size=1024,fmin=0,fmax=12000).transpose(1,2).float())[0].flatten(),dim=0).numpy()
def f0(x):
    z=librosa.resample(x,orig_sr=24000,target_sr=12000);n=768
    if len(z)<=n:return [0,0,0]
    W=z[np.arange(n)+256*np.arange((len(z)-n)//256+1)[:,None]];e=(W**2).mean(1);W=W[e>e.max()*.1];W=W-W.mean(1,keepdims=True);P=np.fft.irfft(np.abs(np.fft.rfft(W,2048))**2)[:,:300];P/=P[:,:1]+1e-12;lo,hi=(24,75) if V=='f' else (30,150);k=P[:,lo:hi].argmax(1)+lo;ok=P[np.arange(len(k)),k]>.45
    return [float(q) for q in np.percentile(12000/k[ok],[10,50,90])] if ok.sum()>2 else [0,0,0]
C=np.array(json.load(open(f'vo/id_{V}.json'))[0][8])*0;D0=[q for q in json.load(open(f'vo/id_{V}.json')) if q[1]!='shout'];C=np.mean([q[8] for q in D0],0);C/=np.linalg.norm(C)
T={f'{k}{i}':t for _,k,i,t,_ in lines()}
if len(sys.argv)>3:T.update(json.load(open(sys.argv[3])))
def one(x,t):
    x=x.astype('float32');z,_=librosa.effects.trim(x,top_db=35);h=''.join(s.text for s in w.transcribe(librosa.resample(z,orig_sr=24000,target_sr=16000),language='ko',beam_size=1)[0]);a,b=norm(t),norm(h);return dict(err=round(ed(a,b)/len(a),2),sim=round(float(C@emb(z)),4),f0=f0(z),dur=round(len(z)/24000,2),rate=round(len(a)/(len(z)/24000),2),cen=float(librosa.feature.spectral_centroid(y=z,sr=24000).mean()),clip=float((np.abs(x)>.985).mean()),h=h.strip())
if __name__=='__main__':
    n=0
    for f in sorted(glob.glob(d+'/*_*.wav')):
        b=os.path.basename(f)[:-4]
        if b in R or b.startswith('ref_'):continue
        k,t=b.rsplit('_',1)
        if k not in T:continue
        R[b]=one(sf.read(f)[0],T[k]);n+=1
        if n%40==0:json.dump(R,open(out,'w'),ensure_ascii=False);print(n,flush=True)
    json.dump(R,open(out,'w'),ensure_ascii=False);print('채점',n,'모두',len(R))
