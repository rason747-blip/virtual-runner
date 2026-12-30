import sys,json,os,numpy as np,soundfile as sf,librosa
sys.path.insert(0,'sh');from pick import best,T
src=open('pack.py').read().split("J={'lines'")[0].replace('from lines import L\n','').split("O='/home")[0]+"\nR=24000\n"+open('pack.py').read().split("R=24000\n")[1].split("J={'lines'")[0]
exec(src);O=sys.argv[1]+'/';J=json.load(open('/home/user/runner-next/friend/shout.json'));keys=[(k,i) for k,v in J['lines'].items() for i in range(len(v))];log={}
for V in'fm':
    C=best(V);xs=[]
    for k,i in keys:
        c=C[f'{k}{i}'][0]
        if (V,k,i)==('m','dist',19) and '이 킬로' in c[7]:c=next(x for x in C['dist19'] if '1킬로' in x[7] and x[6]<=.2)
        if (V,k,i) in {('m','dist',3):'12',('m','dist',5):'10'}:c=next(x for x in C[f'{k}{i}'] if x[1]=={3:'12',5:'10'}[i])
        log[f'{V}{k}{i}']=c;f=f'sh/old{V}/{k}{i}_old.wav' if c[1]=='old' else f'sh{V}/{k}{i}_{c[1]}.wav';x,sr=sf.read(f);x=librosa.effects.trim(x,top_db=38)[0];xs.append(loud(trim(np.pad(x,(900,3000)))))
    pos=sprite(xs,f'shout-{V}.mp3');J[V]={k:[] for k in J['lines']}
    for (k,i),p in zip(keys,pos):J[V][k].append(p)
json.dump(J,open(O+'shout.json','w'),ensure_ascii=False,separators=(',',':'));json.dump(log,open('sh/chosen.json','w'),ensure_ascii=False)
