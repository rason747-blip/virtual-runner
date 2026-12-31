# 여성 거리 외침: 진짜 고함을 본보기로 하고, 사람 음색은 친구 것으로 입힌다
import torch,soundfile as sf,sys,json,time,re
sys.argv,av=['x'],sys.argv;src=open('sh/gen.py').read().split("if __name__")[0];exec(src)
g,a,b=map(int,av[1:4]);torch.set_num_threads(2);L=json.load(open('/home/user/runner-next/friend/shout.json'))['lines']['dist']
m=Qwen3TTSModel.from_pretrained('m/base',device_map='cpu',dtype=torch.bfloat16);sp=m.create_voice_clone_prompt(ref_audio='sh/fspk.wav',ref_text='x',x_vector_only_mode=True)[0].ref_spk_embedding
f,t=[('sh/fr_15.wav','야! 빨리 와! 이백 미터 앞이야! 어디 갔어! 천천히 뛸게! 그대로 따라와!'),('sh/fr_22.wav','야아아! 빨리 와아! 이백 미터 앞이야아! 어디 갔어어! 천천히 뛸게에! 그대로 따라와아!')][g]
q=m.create_voice_clone_prompt(ref_audio=f,ref_text=t)[0]
if g==0 or True:q.ref_spk_embedding=sp
for k in range(a,b):
    for s in(0,10):
        t0=time.time();torch.manual_seed(900+100*g+10*k+s);tx=[('야아! ' if k%2==0 else '야! ')+long(x) for x in L[s:s+10]]
        w,sr=m.generate_voice_clone(text=tx,language=['Korean']*10,voice_clone_prompt=[q]*10,max_new_tokens=60)
        for i,y in enumerate(w):sf.write(f'shn/dist{s+i}_{g}{k}.wav',y,sr)
        print(g,k,s,round(time.time()-t0),flush=True)
