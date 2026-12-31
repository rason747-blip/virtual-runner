import torch,soundfile as sf,sys
from qwen_tts import Qwen3TTSModel
s=int(sys.argv[1]);torch.set_num_threads(2);m=Qwen3TTSModel.from_pretrained('m/vd',device_map='cpu',dtype=torch.bfloat16)
B='Native Korean woman in her mid twenties, bright clear voice. '
D=['She SHOUTS at the top of her lungs to a friend 200 meters away across a stadium, loud strained projected chest-voice yell, long drawn-out vowels, rough and out of breath. Not singing, not speaking.','스물다섯 살 한국인 여성. 운동장 건너편 멀리 있는 친구를 목청이 터지도록 고함쳐 부른다. 배에서 나오는 힘찬 고함, 목이 쉴 듯 거칠고 끝을 길게 끈다. 말하는 것이 아니라 소리를 지른다.','Female Korean sports coach screaming across a huge field, hoarse powerful shout, full chest voice, very loud, angry energy, voice cracking.']
T=['야아아! 빨리 와아! 이백 미터 앞이야아! 어디 갔어어! 천천히 뛸게에! 그대로 따라와아!','야! 빨리 와! 이백 미터 앞이야! 어디 갔어! 천천히 뛸게! 그대로 따라와!'];torch.manual_seed(50+s)
w,sr=m.generate_voice_design(text=T*3,language=['Korean']*6,instruct=[B+d for d in D for _ in T],max_new_tokens=130)
for j,a in enumerate(w):sf.write(f'sh/fr_{s}{j}.wav',a,sr)
