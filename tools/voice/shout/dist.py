# 거리 외침만 더: 숫자는 또렷하게, 끝은 더 길게. 목청껏 외친 본보기만 쓴다
import sys;sys.argv=['x']+sys.argv[1:]
import re;src=open('sh/gen.py').read()
src=src.replace("tx=[long(t) for _,t in p]","tx=[(('야아! ' if take%4==0 else '')+long(t).replace('앞이야아!','앞이야아아!') if take%4!=2 else long(t)) for _,t in p]").replace("I[take%2]","I[(take//2)%2]").replace("Q[take%2]","Q[0]").replace("range(a,b)","range(a,b,2)").replace("s+13","s+10").replace("len(X),13","len(X),10")
exec(src)
