# cut.py 의 발소리(step*), breath.py 의 숨소리(w_*, m_*)를 한 폴더에 모은 것과 옷 스치는 소리(잡음으로 만든 것)를 한 파일로 묶고 자리를 sounds.json 에 적는다
# 쓰는 법: python pack.py <cut.py 출력 폴더> <friend 폴더>
import sys,glob,json,numpy as np,soundfile as sf,librosa
from scipy.signal import butter,sosfilt
D,O=sys.argv[1:3];R=24000;r=np.random.default_rng(5);C=[]
for i in range(6):
    n=int(R*(.17+.03*(i%3)));x=sosfilt(butter(2,[450,2600],'band',fs=R,output='sos'),r.normal(size=n));t=np.linspace(0,1,n)
    e=np.sin(np.pi*t**(.6+.12*(i%3)))**2*(1+.35*np.interp(t,np.linspace(0,1,9),r.normal(size=9)));x*=np.maximum(e,0);C.append(x*.05/np.sqrt((x**2).mean()))
out=[np.zeros(int(.1*R))];at=.1
def put(xs):
    global at;pos=[]
    for x in xs: pos.append([round(at,3),round(len(x)/R,3)]);out.extend([x,np.zeros(int(.25*R))]);at+=len(x)/R+int(.25*R)/R
    return pos
g=lambda t:put([librosa.resample(sf.read(f)[0],orig_sr=44100,target_sr=R) for f in sorted(glob.glob(f'{D}/{t}*.wav'))])
J=json.load(open(O+'/sounds.json'));J['step']=g('step');J['breath']={'f':{'in':g('w_in'),'out':g('w_out')},'m':{'in':g('m_in'),'out':g('m_out')}};J['cloth']=put(C)
sf.write(O+'/sfx.mp3',np.concatenate(out).astype('float32'),R,format='MP3',bitrate_mode='CONSTANT',compression_level=.45);json.dump(J,open(O+'/sounds.json','w'),ensure_ascii=False,separators=(',',':'));print(len(J['step']),{k:{a:len(b) for a,b in v.items()} for k,v in J['breath'].items()},len(J['cloth']),'길이',round(at,1))
