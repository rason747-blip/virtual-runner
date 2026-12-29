# 감정에 맞는 높이, 같은 사람, 정확한 발음으로 문장마다 하나를 고른다. 새것이 뚜렷이 나을 때만 바꾼다
import json,sys,collections,os,numpy as np
sys.path.insert(0,'vo');from mood import *
BASE={'f':245,'m':158};TOP={'f':0,'m':-1.2} # 남자는 높이 올리면 뒤집히므로 덜 올린다
src=open('vo/score.py').read();import re;exec(src[src.index("D='영일"):src.index('def emb')])
_n=norm
def norm(t):return _n(re.sub(r'kg|키로','킬로',t)).replace('띈','뛴').replace('혜혜','헤헤')
def err(t,h):a=norm(t);return round(ed(a,norm(h))/len(a),2)
def table(V):
    R=json.load(open(f'vo/s_n{V}.json'));L={k+str(i):(t,g) for _,k,i,t,g in lines()}
    if V=='m':L.update({k:(t,'shout') for k,t in json.load(open('vo/shout_t.json')).items()})
    C=collections.defaultdict(list)
    for b,r in R.items():
        k,q=b.rsplit('_',1)
        if k not in L:continue
        r['err']=err(L[k][0],r['h']);g=L[k][1];want=5 if g=='shout' else MOOD[g][1];want=want*.8 if V=='m' and want>2 else want;f=r['f0'];s=12*np.log2(f[1]/BASE[V]) if f[1] else 12;rng=12*np.log2(f[2]/f[0]) if f[0] else 0
        c=.13*max(0,abs(s-want)-.7)+22*max(0,.986-r['sim'])+(2.5*r['err'] if r['err']>.1 else 0)+.15*max(0,3-r['rate'])+.15*max(0,r['rate']-6.5)+.12*max(0,abs(r['cen']-2550)/600-1)+(.03*max(0,8-rng) if g in('wow','proud','push','sore','tease') else .03*max(0,rng-9) if g in('plain','calm') else 0)+20*r['clip']
        C[k].append((round(float(c),3),q,round(float(s),1),want,r['sim'],r['err'],r['h']))
    for k in C:C[k].sort()
    return L,C
def best(C,k):
    b=C[k][0];o=next((c for c in C[k] if c[1]=='old'),None);return o if o and o[0]<b[0]+.06 else b
if __name__=='__main__':
    for V in sys.argv[1]:
        L,C=table(V);B={k:best(C,k) for k in L if k in C};bad=[k for k in L if k not in B or B[k][0]>.28];json.dump(bad,open(f'vo/bad_{V}.json','w'))
        print(V,'문장',len(L),'새로 바뀜',sum(b[1]!='old' for b in B.values()),'다시 녹음할 것',len(bad),'점수(낮을수록 좋음) 전',np.mean([c[0] for k in B for c in C[k] if c[1]=='old']).round(3) if any(c[1]=='old' for k in B for c in C[k]) else '-','후',np.mean([b[0] for b in B.values()]).round(3))
        for g in list(MOOD)+['shout']:
            K=[k for k in B if L[k][1]==g]
            if K:o=[c[2] for k in K for c in C[k] if c[1]=='old'];print(f'  {g:7s}',len(K),'목표',B[K[0]][3],'높이 전',np.percentile(o,[10,50,90]).round(1) if o else '-','후',np.percentile([B[k][2] for k in K],[10,50,90]).round(1),'닮음 최저',min(B[k][4] for k in K),'틀린 발음',[(k,B[k][6]) for k in K if B[k][5]>.12][:4])
