# 남성: 지금 목소리의 설계 그대로, 감정만 다른 견본을 만든다. 말투는 여기서, 음색은 늘 mm/ref3 에서 가져온다
import torch,soundfile as sf
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4);m=Qwen3TTSModel.from_pretrained('m/vd',device_map='cpu',dtype=torch.bfloat16)
B='Native Korean man in his late twenties, standard Seoul accent. Warm mid-low voice, playful close friend, natural and unpolished, not like an announcer, slightly out of breath while jogging. '
R={'calm':('괜찮아, 천천히 가자. 숨부터 고르고, 어깨에 힘 빼. 그래, 그렇게.','He speaks softly and calmly, slow and soothing, low and gentle.'),
'warm':('잘하고 있어, 진짜로. 여기까지 온 것만으로도 대단한 거야. 같이 가자.','He encourages warmly and sincerely, caring and heartfelt.'),
'bright':('어, 왔네? 좋아, 오늘 날씨 진짜 좋다! 자, 가볍게 출발하자!','He is cheerful, smiling and light, in a great mood.'),
'wow':('우와, 뭐야! 언제 이렇게 빨라졌어? 대박, 진짜 빠르다!','He is suddenly surprised and thrilled, voice jumping up with excitement, amazed laugh.'),
'tease':('어디 갔어? 설마 벌써 지친 거야? 헤헤, 나 먼저 간다?','He teases playfully with a smirk, relaxed and mischievous.'),
'proud':('하하, 내가 이겼다! 봤지? 이번엔 내가 더 빨랐다고!','He is triumphant, laughing out loud, bragging joyfully after winning.'),
'sore':('아, 졌다! 진짜 아깝네. 인정, 너 진짜 빠르다. 다음엔 안 져.','He just lost a race, frustrated and regretful, sighing yet admitting it with a laugh.'),
'push':('지금이야, 달려! 마지막이다! 조금만 더, 끝까지 가자!','He urges with full force, urgent, intense and powerful, pushing through the final sprint.'),
'firm':('나 안 기다린다. 끝까지 따라와. 오늘은 제대로 승부야.','He is serious and determined, low, firm and competitive.'),
'shout':('야, 빨리 와! 나 여기 있어! 이백 미터 앞이야! 그대로 따라와!','He calls out loudly to a friend far away across a field, projected chest voice, strong and full, NOT falsetto, not screaming.')}
for q in range(3):
    K=list(R);torch.manual_seed(200+q);w,sr=m.generate_voice_design(text=[R[k][0] for k in K],language=['Korean']*len(K),instruct=[B+R[k][1] for k in K],max_new_tokens=110)
    for k,a in zip(K,w):sf.write(f'nm/ref_{k}_{q}.wav',a,sr)
    print(q,flush=True)
print('DONE')
