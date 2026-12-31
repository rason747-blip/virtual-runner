import sys,json,glob,os;sys.path.insert(0,'sh');from tail import *;from multiprocessing import Pool
def g(f):return f,calm(sf.read(f)[0])
if __name__=='__main__':
    p='sh/calm.json';D=json.load(open(p)) if os.path.exists(p) else {};F=[f for f in glob.glob('sh[no]/*_*.wav') if f not in D]
    with Pool(4) as P:D.update(P.map(g,F,8))
    json.dump(D,open(p,'w'));print(len(D))
