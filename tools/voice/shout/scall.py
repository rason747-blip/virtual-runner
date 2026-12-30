import sys,os,json;V=sys.argv[1];sys.argv=['x',V];exec(open('sh/sc.py').read().split("if __name__=='__main__'")[0])
T={f'{k}{i}':t for k,v in json.load(open('/home/user/runner-next/friend/shout.json'))['lines'].items() for i,t in enumerate(v)};out=f'sh/s_{V}.json';S=json.load(open(out)) if os.path.exists(out) else {}
import re
F=sorted(glob.glob(f'sh{V}/*_*.wav'))+sorted(glob.glob(f'sh/old{V}/*.wav'))
for n,f in enumerate(F):
    b=os.path.basename(f)[:-4]
    if b in S:continue
    k=b.rsplit('_',1)[0];x=sf.read(f)[0].astype('f4');r=one(x,T[k]);z=lambda s:re.sub(r'(.)\1+',r'\1',re.sub('[아어오우이에]+(?=$)','',norm(s)))
    a=''.join(z(q) for q in re.split('[!?.,]',T[k]));h=''.join(z(q) for q in re.split('[!?.,]',r['h'].replace('kg','킬로')));h=re.sub('^(야|아)+','',h) if not T[k].startswith('야') and h.startswith('야') else h;r['err']=round(ed(a,h)/max(1,len(a)),2);r['eff']=eff(x);S[b]=r
    if n%30==0:json.dump(S,open(out,'w'),ensure_ascii=False);print(n,len(F),flush=True)
json.dump(S,open(out,'w'),ensure_ascii=False);print('모두',len(S))
