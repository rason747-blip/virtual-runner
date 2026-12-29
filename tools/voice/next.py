# 다음 사람이 나타나며 하는 페이스 말만 lead-*.mp3 에서 잘라 작은 파일로 묶는다. 쓰는 법: python next.py <friend 폴더>
import json,subprocess,sys,numpy as np
F=sys.argv[1]+'/';D=json.load(open(F+'lead.json'));R=44100;out={}
for v in 'fm':
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',F+f'lead-{v}.mp3','-f','f32le','-ac','1','-ar',str(R),'-'],capture_output=True,check=True).stdout,'<f4');a=[];o=[np.zeros(R//5,'f4')];n=R//5
    for at,ln in D[v]['pace']:
        s=x[int(at*R):int((at+ln)*R)];a.append([round(n/R,3),ln]);o+=[s,np.zeros(R//5,'f4')];n+=len(s)+R//5
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','1','-ar',str(R),'-i','-','-b:a','160k',F+f'next-{v}.mp3'],input=np.concatenate(o).tobytes(),check=True);out[v]=a
json.dump(out,open(F+'next.json','w'),separators=(',',':'))
