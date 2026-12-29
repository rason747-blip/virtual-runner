import torch,soundfile as sf,sys,os,time
sys.path.insert(0,'vo')
from mood import *
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4);m=Qwen3TTSModel.from_pretrained('m/cv',device_map='cpu',dtype=torch.bfloat16)
W3=[{'wow':'아주 높은 목소리로 깜짝 놀라서 까르르 웃듯 신나게 소리친다','push':'높고 큰 목소리로 온 힘을 다해 외친다','proud':'높은 목소리로 신나서 웃으며 자랑한다','bright':'높고 환한 목소리로 활짝 웃으며 말한다'},{'wow':'excited and surprised, high-pitched, bursting with joy','push':'urgent, powerful, high energy, cheering loudly','proud':'triumphant, laughing, high-pitched and gleeful','bright':'cheerful, smiling, bright high voice','calm':'soft, calm, low voice','tease':'playful, giggling, teasing'},{}]
A=[x for x in lines()];A.sort(key=lambda x:(x[4]=='plain',len(x[3])))
if len(sys.argv)>3:B=set(json.load(open(sys.argv[3])));A=[x for x in A if x[1]+str(x[2]) in B]
for take in range(int(sys.argv[1]),int(sys.argv[2])):
    X=[x for x in A if not os.path.exists(f'nf/{x[1]}{x[2]}_{take}.wav') and (x[4]!='plain' or take<2 or len(sys.argv)>3)]
    for b in range(0,len(X),16):
        p=X[b:b+16];t=time.time();torch.manual_seed(1000*take+b+3);w,sr=m.generate_custom_voice(text=[x[3] for x in p],language=['Korean']*len(p),speaker=['Sohee']*len(p),instruct=[(WHO+W3[take%3].get(x[4],MOOD[x[4]][0])+'.') for x in p],max_new_tokens=min(70,20+3*max(len(x[3]) for x in p)))
        for x,a in zip(p,w):sf.write(f'nf/{x[1]}{x[2]}_{take}.wav',a,sr)
        print(take,b,len(X),round(time.time()-t),flush=True)
print('DONE')
