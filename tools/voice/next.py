# 다음 사람의 말(존댓말 두 가지 x 페이스 45개 x 두 목소리)을 next-*.mp3 와 next.json 으로 묶는다. 고른 녹음은 score10.py 가 정한다
import json,sys,subprocess,librosa,numpy as np,soundfile as sf
from lines10 import L
src=open('pack.py').read();src=src[:src.index("J={'lines'")].replace("/home/user/runner-voice/",sys.argv[1]+'/').replace('from lines import L\n','');exec(src)
J={'lines':{k[-1]:v for k,v in L.items()}}
for g,d in(('f','f10'),('m','m10')):
    S=json.load(open(d+'.json'));keys=[(k,i) for k in L for i in range(45)]
    pos=sprite([loud(trim(sf.read(f'{d}/{k}{i}_{S[f"{k}{i}"][0][1]}.wav')[0])) for k,i in keys],f'next-{g}.mp3');J[g]={'a':pos[:45],'b':pos[45:]}
    print(g,'길이',min(p[1] for p in pos),max(p[1] for p in pos))
json.dump(J,open(O+'next.json','w'),ensure_ascii=False,separators=(',',':'))
