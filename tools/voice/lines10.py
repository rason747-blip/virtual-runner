B='공원에서 달리다가 처음 만난 옆 사람에게 말을 거는 이십대 러너. 친절하고 예의 바른 존댓말로, 숨이 살짝 찬 채 자연스럽게. '
N='영 일 이 삼 사 오 육 칠 팔 구 십'.split()
def say(s):
    m,r=divmod(s,60);return N[m]+'분'+(' '+({1:''}.get(r//10,N[r//10]))+'십초' if r else '')
P=[190+10*i for i in range(45)]
S='밝고 가볍게, 부담 주지 않는 목소리로'
# 두 가지 말. 다음 사람마다 번갈아 쓴다
L={'nexta':[f'저 {say(p)} 페이스로 뛰는데, 같이 가실래요?' for p in P],'nextb':[f'{say(p)} 페이스예요. 괜찮으시면 따라오세요!' for p in P]}
ALL=[(k,i,t,B+S) for k,ts in L.items() for i,t in enumerate(ts)]
