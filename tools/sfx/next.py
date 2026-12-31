# 다음 사람의 발소리: 길에서 녹음한 것은 주변에 울려서 쓰지 않는다. 울림 없는 친구의 발소리를 조금 낮고 묵직하게 만들어 쓴다. build.py 다음, pack.py 앞에 돌린다
import pickle,sys,librosa;sys.path.insert(0,'big')
s=open('big/build.py').read();exec(s[:s.index('import librosa;F0=')]);C=pickle.load(open('big/fin/clips.pkl','rb'))
m=lambda Z:float(np.median([K(z[:int(.26*R)]) for z in Z]));want=m(C['step']);Z=[fade(librosa.resample(z,orig_sr=R,target_sr=int(R/.92)),.006,.12) for z in C['step']]
a=m(Z);Z=[z*want/a for z in Z] # 센 디딤을 누르면 여운이 커져 울리는 것처럼 들리므로 크기만 맞춘다
C['step2']=[z*min(1,.92/np.abs(z).max()) for z in Z];print(len(Z),'크기',round(m(C['step2']),4),'최고',round(max(np.abs(z).max() for z in C['step2']),2),'누른 걸음',sum(np.abs(z).max()>.92 for z in Z));pickle.dump(C,open('big/fin/clips.pkl','wb'))
