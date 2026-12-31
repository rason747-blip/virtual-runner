import torch,soundfile as sf,sys,json,time,os
av=sys.argv;src=open('sh/gen.py').read().split("if __name__")[0];exec(src);a,b=map(int,av[1:3]);torch.set_num_threads(2)
A=[(f'{k}{i}',t) for k,v in json.load(open('/home/user/runner-next/friend/shout.json'))['lines'].items() if k!='dist' for i,t in enumerate(v)];only=json.load(open(av[3])) if len(av)>3 else None
if only:A=[x for x in A if x[0] in only]
A.sort(key=lambda x:len(x[1]))
m=Qwen3TTSModel.from_pretrained('m/base',device_map='cpu',dtype=torch.bfloat16);sp=m.create_voice_clone_prompt(ref_audio='sh/fspk.wav',ref_text='x',x_vector_only_mode=True)[0].ref_spk_embedding
q=m.create_voice_clone_prompt(ref_audio='sh/fr_22.wav',ref_text='야아아! 빨리 와아! 이백 미터 앞이야아! 어디 갔어어! 천천히 뛸게에! 그대로 따라와아!')[0];q.ref_spk_embedding=sp
for k in range(a,b):
    for s in range(0,len(A),12):
        p=A[s:s+12]
        if all(os.path.exists(f'sho/{x[0]}_{k}.wav') for x in p):continue
        t0=time.time();torch.manual_seed(3000+100*k+s);w,sr=m.generate_voice_clone(text=[(('야! ' if k%2 and not t.startswith('야') and n.startswith('kms') else '')+long(t)) for n,t in p],language=['Korean']*len(p),voice_clone_prompt=[q]*len(p),max_new_tokens=min(75,24+3*max(len(x[1]) for x in p)))
        for x,y in zip(p,w):sf.write(f'sho/{x[0]}_{k}.wav',y,sr)
        print(k,s,round(time.time()-t0),flush=True)
print('DONE')
