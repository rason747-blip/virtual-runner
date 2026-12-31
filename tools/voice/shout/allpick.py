import json,collections,numpy as np,re
C=collections.defaultdict(list)
def cost(n,r):
    f=r['ft'];return round(float(.35*max(0,6.5-r['eff'][1])+6*max(0,r['err']-(.09 if n in('dist19',) or not n.startswith('dist') else 0))+25*max(0,.94-r['sim'])+.225*abs(12*np.log2(max(f[2],1)/570))+.1*max(0,13-f[0])+20*r['clip']+(1.5 if r['dur']>(5.5 if n in('dist19',) else 3.6 if n.startswith('dist') else 6) else 0)),2)
for d in('shn','sho'):
    for b,r in json.load(open(d+'/s.json')).items():
        n,q=b.split('_');C[n].append((cost(n,r),f'{d}/{b}.wav',r['err'],r['eff'][1],r['sim'],r['ft'][2],r['ft'][0],r['dur'],r['h']))
for n in C:C[n].sort()
B={n:C[n][0][1] for n in C}
if __name__=='__main__':
    for n in C:
        if not n.startswith('dist') or n=='dist17':print(n,C[n][0])
    print('아쉬움',[n for n in C if C[n][0][0]>1.6])
