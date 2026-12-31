# 들숨과 날숨의 이름표를 바로잡는다. build.py 는 큰 쪽을 날숨으로 보는데, 원래 녹음의 차례와 음색을 대조하니 틀린 짝이 있었다. pack.py 다음, onset.py 앞이나 뒤에 한 번만 돌린다
import json,sys
p=sys.argv[1]+'/sounds.json';J=json.load(open(p));m,f=J['breath']['m'],J['breath']['f']
for i in(0,8,9,19):m['in'][i],m['out'][i]=m['out'][i],m['in'][i]
for k in('in','out'):f[k][2]=f[k][6] # 둘 다 들숨이던 짝은 다른 짝으로 채운다
for k in('in','out'):m[k][7]=m[k][3];m[k][0]=m[k][5] # 들숨이 날숨과 뚜렷이 구분되지 않던 짝은 다른 짝으로 채운다
json.dump(J,open(p,'w'),ensure_ascii=False,separators=(',',':'))
