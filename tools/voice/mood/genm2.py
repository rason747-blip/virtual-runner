# 남성: 음색은 늘 mm/ref3, 말투만 감정별 견본에서
import torch,soundfile as sf,sys,os,time,json,re,numpy as np,librosa
sys.path.insert(0,'vo')
from mood import *
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4);m=Qwen3TTSModel.from_pretrained('m/base',device_map='cpu',dtype=torch.bfloat16)
S={n:json.load(open(F+n+'.json')) for n in('sounds','lead')};X={'sounds':librosa.load(F+'m.mp3',sr=24000)[0],'lead':librosa.load(F+'lead-m.mp3',sr=24000)[0]}
def mix(name,ks):
    o=[];t=[]
    for k,i in ks:
        n='sounds' if k in S['sounds']['lines'] else 'lead';a,l=S[n]['m'][k][i];o+=[X[n][int(a*24000):int((a+l)*24000)],np.zeros(4800,'float32')];t.append(S[n]['lines'][k][i])
    f=f'nm/ref_{name}.wav';sf.write(f,np.concatenate(o),24000);return f,' '.join(t)
T=dict(re.findall(r"'(\w+)':\('(.*?)','He",open('vo/refm.py').read()));T0='야, 너 오늘 컨디션 좋은가 보다? 나 숨차 죽겠는데. 하하, 그래도 같이 뛰니까 진짜 좋네. 조금만 더 가 보자!'
REF={'plain':('mm/ref3.wav',T0),'calm':('nm/ref_calm_2.wav',T['calm']),'warm':('nm/ref_warm_1.wav',T['warm']),'tease':('nm/ref_tease_0.wav',T['tease']),'sore':('nm/ref_sore_1.wav',T['sore']),'firm':('nm/ref_firm_0.wav',T['firm']),
'bright':mix('Bright',[('start',2),('closer',2),('done',2)]),'wow':mix('Wow',[('up',0),('closer',0),('pass',3)]),'push':mix('Push',[('replast',0),('last',2),('behind',3)]),'proud':mix('Proud',[('win',1),('finwin',1),('back',3)]),'shout':mix('Shout',[('replast',0),('go',0),('closer',0),('behind',3)])}
p0=m.create_voice_clone_prompt(ref_audio='mm/ref3.wav',ref_text=T0)[0];Q={}
for k,(f,t) in REF.items():q=m.create_voice_clone_prompt(ref_audio=f,ref_text=t)[0];q.ref_spk_embedding=p0.ref_spk_embedding;Q[k]=q
A=[(k+str(i),t,g) for _,k,i,t,g in lines()];SH=[(f'sh-{k}{i}',t,'shout') for k,v in json.load(open(F+'shout.json'))['lines'].items() for i,t in enumerate(v)];json.dump({a:t for a,t,_ in SH},open('vo/shout_t.json','w'),ensure_ascii=False);A+=SH
A.sort(key=lambda x:(x[2]=='plain',x[2],len(x[1])))
if len(sys.argv)>3:B=set(json.load(open(sys.argv[3])));A=[x for x in A if x[0] in B]
for take in range(int(sys.argv[1]),int(sys.argv[2])):
    Y=[x for x in A if not os.path.exists(f'nm/{x[0]}_{take}.wav') and (x[2]!='plain' or take<2 or len(sys.argv)>3)]
    for b in range(0,len(Y),12):
        p=Y[b:b+12];t=time.time();torch.manual_seed(1000*take+b+3);w,sr=m.generate_voice_clone(text=[x[1] for x in p],language=['Korean']*len(p),voice_clone_prompt=[Q[x[2]] for x in p],max_new_tokens=min(70,20+3*max(len(x[1]) for x in p)))
        for x,a in zip(p,w):sf.write(f'nm/{x[0]}_{take}.wav',a,sr)
        print(take,b,len(Y),round(time.time()-t),flush=True)
print('DONE')
