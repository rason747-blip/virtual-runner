# 멀리서 부르는 목소리. 끝을 길게 끌며 목청껏 외친다
import torch,soundfile as sf,sys,os,json,gc,time
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4);V=['아','에','야','에','어','에','여','에','오','아','에','에','오','우','어','에','이','우','으','이','이']
def long(t):
    o='';W=t.replace('야, 빨리','야! 빨리')
    for i,c in enumerate(W):
        o+=c
        if W[i+1:i+2] in '!?' and W[i+1:i+2] and '가'<=c<='힣' and (ord(c)-0xAC00)%28==0:o+={'야':'아','여':'어'}.get(V[(ord(c)-0xAC00)//588 and ((ord(c)-0xAC00)%588)//28],V[((ord(c)-0xAC00)%588)//28])
    return o
if __name__=='__main__':
    who=sys.argv[1];a,b=map(int,sys.argv[2:4]);only=set(json.load(open(sys.argv[4]))) if len(sys.argv)>4 else None
    A=[(f'{k}{i}',t) for k,v in json.load(open('/home/user/runner-next/friend/shout.json'))['lines'].items() for i,t in enumerate(v)];A.sort(key=lambda x:len(x[1]));print([long(t) for _,t in A][:12])
    I=['있는 힘껏 목청이 터지도록 고함친다. 백 미터 떨어진 친구를 부르며 끝을 길게 끈다.','SHOUTING at the top of her lungs to a friend 100 meters away across a stadium, strained projected yell, long drawn-out vowels']
    if who=='f' and a>=4:
        m=Qwen3TTSModel.from_pretrained('m/base',device_map='cpu',dtype=torch.bfloat16);q=m.create_voice_clone_prompt(ref_audio='sh/fref.wav',ref_text='야아! 빨리 와아! 오십 미터 앞이야아! 천천히 와아! 나 어디 안 가아! 발소리 커진다아! 계속 와아!')[0];q.ref_spk_embedding=m.create_voice_clone_prompt(ref_audio='sh/fspk.wav',ref_text='x',x_vector_only_mode=True)[0].ref_spk_embedding;Q=[q,q]
    elif who=='f':m=Qwen3TTSModel.from_pretrained('m/cv',device_map='cpu',dtype=torch.bfloat16)
    else:
        m=Qwen3TTSModel.from_pretrained('m/base',device_map='cpu',dtype=torch.bfloat16);T0='야, 너 오늘 컨디션 좋은가 보다? 나 숨차 죽겠는데. 하하, 그래도 같이 뛰니까 진짜 좋네. 조금만 더 가 보자!'
        p0=m.create_voice_clone_prompt(ref_audio='mm/ref3.wav',ref_text=T0)[0];Q=[]
        for f,t in(('sh/mref_0_0.wav','야, 빨리 와! 이백 미터 앞이야! 어디 갔어! 천천히 뛸게! 그대로 따라와!'),('sh/mref_0_1.wav','야아아! 빨리 와아! 이백 미터 앞이야아! 어디 갔어어! 천천히 뛸게에! 그대로 따라와아!')):
            q=m.create_voice_clone_prompt(ref_audio=f,ref_text=t)[0];q.ref_spk_embedding=p0.ref_spk_embedding;Q.append(q)
    for take in range(a,b):
        X=[x for x in A if (only is None or x[0] in only) and not os.path.exists(f'sh{who}/{x[0]}_{take}.wav')]
        for s in range(0,len(X),13):
            p=X[s:s+13];t0=time.time();torch.manual_seed(100*take+s);tx=[long(t) for _,t in p];n=min(60,24+3*max(len(t) for t in tx))
            w,sr=m.generate_custom_voice(text=tx,language=['Korean']*len(p),speaker=['Sohee']*len(p),instruct=[I[take%2]]*len(p),max_new_tokens=n) if who=='f' and a<4 else m.generate_voice_clone(text=tx,language=['Korean']*len(p),voice_clone_prompt=[Q[take%2]]*len(p),max_new_tokens=n)
            for x,y in zip(p,w):sf.write(f'sh{who}/{x[0]}_{take}.wav',y,sr)
            print(who,take,s,len(X),round(time.time()-t0),flush=True)
    print('DONE')
