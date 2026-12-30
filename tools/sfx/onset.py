# 숨마다 귀에 들리기 시작하는 순간(초)을 sounds.json 에 적는다. 소리는 건드리지 않는다. onset.py <friend 폴더>
import json,librosa,numpy as np,sys
p=sys.argv[1]+'/sounds.json';J=json.load(open(p));R=44100;x=librosa.load(sys.argv[1]+'/sfx.mp3',sr=R)[0];n=int(R*.025)
for v in'fm':
    for k in('in','out'):
        for c in J['breath'][v][k]:
            y=x[int(c[0]*R):int((c[0]+c[1])*R)];e=np.sqrt(np.convolve(y**2,np.ones(n)/n,'same'));c[2:]=[round(float(np.argmax(e>np.percentile(e,95)*.35))/R,3)]
json.dump(J,open(p,'w'),ensure_ascii=False,separators=(',',':'))
