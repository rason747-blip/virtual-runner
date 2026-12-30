# build.py 가 자른 소리를 한 파일로 묶고 자리를 sounds.json 에 적는다. 쓰는 법: python pack.py <friend 폴더>
import sys,json,pickle,numpy as np,soundfile as sf
O=sys.argv[1];R=44100;C=pickle.load(open('big/fin/clips.pkl','rb'));out=[np.zeros(int(.1*R))];n=len(out[0])
def put(X):
    global n;p=[]
    for x in X:p.append([round(n/R,4),round(len(x)/R,3)]);out.extend([x,np.zeros(int(.12*R))]);n+=len(x)+int(.12*R)
    return p
J=json.load(open(O+'/sounds.json'));J['step']=put(C['step']);J['step2']=put(C['step2']);J['breath']={v:{k:put(C['breath'][v][k]) for k in('in','out')} for v in'fm'}
sf.write(O+'/sfx.mp3',np.concatenate(out).astype('f4'),R,format='MP3',bitrate_mode='CONSTANT',compression_level=.4);json.dump(J,open(O+'/sounds.json','w'),ensure_ascii=False,separators=(',',':'));print('길이',round(n/R,1))
