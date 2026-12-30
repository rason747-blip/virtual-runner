import json,collections,numpy as np,sys
T={f'{k}{i}':t for k,v in json.load(open('/home/user/runner-next/friend/shout.json'))['lines'].items() for i,t in enumerate(v)}
def best(V):
    S=json.load(open(f'sh/s_{V}.json'));C=collections.defaultdict(list);base={'f':245,'m':158}[V]
    for b,r in S.items():
        k,q=b.rsplit('_',1);t,c=r['eff'];st=12*np.log2(r['f0'][1]/base) if r['f0'][1] else 15
        # 외치는 힘이 먼저, 그다음 정확한 발음, 같은 사람다움, 너무 뒤집힌 높이는 뺀다
        s=.10*max(0,1-t)+.16*max(0,5-c)+4*max(0,r['err']-.05)+12*max(0,.96-r['sim'])+.10*max(0,st-10)+.1*max(0,3-st)+20*r['clip']+.6*max(0,.8-r['dur'])
        C[k].append((round(float(s),2),q,t,c,round(float(st),1),r['sim'],r['err'],r['h']))
    for k in C:C[k].sort()
    return C
if __name__=='__main__':
    for V in sys.argv[1]:
        C=best(V);new={k:next(c for c in C[k] if c[1]!='old') for k in T};m=lambda X,i:round(float(np.median([x[i] for x in X])),2)
        O=[next(c for c in C[k] if c[1]=='old') for k in T];N=[C[k][0] for k in T];print(V,'중간값 [점수,힘,외침,높이,닮음] 그제',[m(O,i) for i in(0,2,3,4,5)],'새것',[m(N,i) for i in(0,2,3,4,5)],'옛것 유지',sum(c[1]=='old' for c in N));bad=[k for k in T if C[k][0][0]>.75];print(' 아쉬움',len(bad),[(k,C[k][0]) for k in bad][:14]);json.dump(bad,open(f'sh/bad_{V}.json','w'))
