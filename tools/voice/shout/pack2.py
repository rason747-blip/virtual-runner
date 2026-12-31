# 여성 외침만 다시 묶는다. 남성은 그대로
import sys,json,os,numpy as np,soundfile as sf,librosa
sys.path.insert(0,'sh');from allpick import B
s=open('pack.py').read();O='sh/new/';os.makedirs(O,exist_ok=True);R=24000;exec(s[s.index('def trim'):s.index("J={'lines'")])
J=json.load(open('/home/user/virtual-runner/friend/shout.json'));keys=[(k,i) for k,v in J['lines'].items() for i in range(len(v))];xs=[]
for k,i in keys:x=librosa.effects.trim(sf.read(B[f'{k}{i}'])[0],top_db=38)[0];xs.append(loud(trim(np.pad(x,(900,3000)))))
pos=sprite(xs,'shout-f.mp3');J['f']={k:[] for k in J['lines']}
for (k,i),p in zip(keys,pos):J['f'][k].append(p)
json.dump(J,open(O+'shout.json','w'),ensure_ascii=False,separators=(',',':'));print('묶음',len(xs))
