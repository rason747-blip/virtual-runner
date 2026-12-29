# HUTUBS(TU Berlin, CC BY 4.0, doi.org/10.14279/depositonce-8487) 측정값을 build.py 가 읽는 꼴로 바꾼다
# 쓰는 법: python hutubs.py <pp11, pp22, pp24, pp27 의 *_HRIRs_measured.sofa 폴더>. prep.py 가 만든 all.npy(SADIE)에 더한다
import sys,os,glob,numpy as np,h5py
from prep import an,N
def one(p):
    h=h5py.File(p);d=h['Data.IR'][:];s=h['SourcePosition'][:];g={(int(round(a))%360,int(round(e))):i for i,(a,e,_) in enumerate(s)};els=[-30,-20,-10,0];gz=np.arange(0,181,10);L=np.zeros((19,4,2,N//2+1));D=np.zeros((19,4))
    for i,a in enumerate(gz):
        for j,e in enumerate(els): m,q=an(d[g[((360-a)%360,e)]].T);L[i,j]=m.T;D[i,j]=q
    # 아래쪽 자리(-40, -50 도)는 12, 15도 간격이라 이웃한 두 자리에서 만든다
    # 모든 방향의 평균 색(귓구멍 입구와 장비)을 빼서 이어폰용으로 고른다. 방향마다 맡은 넓이로 무게를 준다
    E=np.round(s[:,1]);n={e:(E==e).sum() for e in set(E)};W=np.array([max(np.cos(np.radians(e)),.01)/n[e] for e in E]);W/=W.sum();Pw=np.abs(np.fft.rfft(d,N,axis=2))**2;df=np.log(np.sqrt((Pw*W[:,None,None]).sum(0))).mean(0);fr=np.fft.rfftfreq(N,1/44100);df[fr>17000]=df[fr<=17000][-1]
    L-=df;X=[]
    for e,st in((-50,15),(-40,12)):
        A={a:an(d[g[((360-a)%360,e)]].T) for a in range(0,181,st)};k=np.arange(0,181,st);l=np.zeros((19,2,N//2+1));t=np.zeros(19)
        for i,a in enumerate(gz):
            u=min(a/st,len(k)-1.001);c=int(u);u-=c;p0,p1=A[k[c]],A[k[c+1]];l[i]=((1-u)*p0[0]+u*p1[0]).T-df;t[i]=(1-u)*p0[1]+u*p1[1]
        X.append((l,t))
    L=np.concatenate([np.stack([x[0] for x in X],1),L],1);D=np.concatenate([np.stack([x[1] for x in X],1),D],1);return os.path.basename(p).split('_')[0],(gz,np.array([-50,-40]+els),L,D)
if __name__=='__main__':
    R=np.load('all.npy',allow_pickle=True).item();S=dict(map(one,[f'{sys.argv[1]}/{k}_HRIRs_measured.sofa' for k in('pp24','pp27','pp22','pp11')]));np.save('all.npy',{'sadie':R['sadie'],**S},allow_pickle=True)
    if '--all' in sys.argv: np.save('hutd.npy',dict(map(one,sorted(glob.glob(sys.argv[1]+'/*.sofa')))),allow_pickle=True) # judge.py 가 쓰는 96명
