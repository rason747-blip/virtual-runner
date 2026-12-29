# 96명이 이 표를 이어폰으로 들으면 앞뒤를 맞히나: 자기 귀의 모든 방향과 견주어 가장 닮은 방향을 고르는 계산 모형
import os;os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np,build as B
from concurrent.futures import ProcessPoolExecutor
f=B.f;ed=np.geomspace(700,12000,21);bd=[(f>=a)&(f<b) for a,b in zip(ed,ed[1:])];H=dict(np.load('hutd.npy',allow_pickle=True).item())
A=np.concatenate([np.arange(0,181,10)]);TM=np.array([[[ [H[k][2][list(H[k][0]).index(a),-1,e][b].mean()*8.686 for b in bd] for e in(0,1)] for a in A] for k in H]) # 사람,방위,귀,대역
TG=np.gradient(TM,axis=-1);G=[1,2,3,5,8,12,20]
DEF={k:getattr(B,k) for k in('KEEP','BAND','WB','NEAR','FROM','TO','END','FG')};cen=np.sqrt(ed[1:]*ed[:-1]);sh=1/(1+(3000/cen)**2)
def run(a):
    s,p=a
    for k,v in {**DEF,**p}.items():setattr(B,k,v)
    T=B.table(s);o=[]
    for g in G:
        z=[]
        for sg in(1,-1):
            r=T[int(round(np.arcsinh(sg*g/.6)/B.STEP+44))];L=np.array([[10*np.log10(sum((np.abs(np.fft.rfft(r[i][e],1024))**2) for i in(0,1))[b].mean()+1e-12) for b in bd] for e in(0,1)]);L=L+sh*(0 if sg>0 else -6*np.clip((g-.2)/1.5,0,1));D=np.gradient(L,axis=-1);ild=(L[1]-L[0]).mean();ti=(TM[:,:,1]-TM[:,:,0]).mean(-1)
            dst=((D[None,None,1]-TG[:,:,1])**2).mean(-1)+.4*((D[None,None,0]-TG[:,:,0])**2).mean(-1)+((ild-ti)/6)**2;pr=np.exp(-dst/2);pr/=pr.sum(1,keepdims=True);fr=pr[:,A<90].sum(1)+.5*pr[:,A==90].sum(1);az=[np.degrees(np.arctan2(B.side(u*g),u*g)) for u in(1,-1)];q=[pr[:,np.abs(A-v).argmin()] for v in az];z+=[fr if sg>0 else 1-fr,np.full(96,ild),(q[0] if sg>0 else q[1])/(q[0]+q[1])]
        o.append(z)
    return np.array(o) # 거리,(앞맞힘,두귀차,뒤맞힘,두귀차),사람
if __name__=='__main__':
    E=['sadie','pp24','pp27','pp22','pp11'];V={'지금 표':{},'차이를 키우지 않음':dict(KEEP=.25,BAND=0)}
    J=[(s,p) for p in V.values() for s in E]
    with ProcessPoolExecutor(4) as x:Z=np.array(list(x.map(run,J))).reshape(len(V),5,len(G),6,96)
    for i,n in enumerate(V):
        z=Z[i];b=((z[:,:,0]+z[:,:,3])/2).mean(1).max(0).mean();print(f'{n:8} 앞 맞힘',(z[:,:,0].mean((0,2))*100).round(),'뒤 맞힘',(z[:,:,3].mean((0,2))*100).round(),'귀 고른 뒤 평균 %.0f%%'%(b*100),'| 두 귀 차이 앞',z[:,:,1].mean((0,2)).round(1),'뒤',z[:,:,4].mean((0,2)).round(1),'| 자리 규칙을 알 때 %.0f%%'%(((z[:,:,2]+z[:,:,5])/2).mean(1).max(0).mean()*100),((z[:,:,2]+z[:,:,5])/2*100).mean((0,2)).round())
