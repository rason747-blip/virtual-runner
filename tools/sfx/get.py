import json,sys,os,time,concurrent.futures as cf,pyarrow.parquet as pq,collections
from huggingface_hub import HfFileSystem
R='benjamin-paine/freesound-laion-640k';fs=HfFileSystem();O=sys.argv[1];W=set(map(int,sys.argv[2:]));G=collections.defaultdict(list)
for l in open('big/meta.jsonl'):
    d=json.loads(l)
    for r in d['r']:
        if r[6] in W and not os.path.exists(f'{O}/{r[6]}.bin'):G[d['f'],r[0]].append(r)
def one(k):
    for q in range(3):
        try:
            with fs.open(f'datasets/{R}/{k[0]}','rb',block_size=2**22) as h:
                t=pq.ParquetFile(h).read_row_group(k[1],columns=['audio'])['audio']
                for r in G[k]:
                    a=t[r[1]].as_py();open(f'{O}/{r[6]}.bin','wb').write(a['bytes'])
            return len(G[k])
        except Exception as e:E=e;time.sleep(2)
    print('실패',k,E)
with cf.ThreadPoolExecutor(6) as x:print(sum(v or 0 for v in x.map(one,G)),'받음')
