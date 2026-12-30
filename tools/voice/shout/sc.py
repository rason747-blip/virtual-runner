import glob,sys,json,numpy as np,soundfile as sf,librosa,torch
FF=sys.argv[2:];sys.argv=['x','nf',sys.argv[1]];sys.path.insert(0,'vo');src=open('vo/score.py').read().split("if __name__")[0];exec(src)
from transformers import ClapModel,ClapProcessor
M=ClapModel.from_pretrained('br/clap').eval();P=ClapProcessor.from_pretrained('br/clap')
TT=['a person shouting loudly to someone far away','someone yelling at the top of their lungs outdoors','a person talking calmly','a narrator speaking softly'];tx=P(text=TT,return_tensors='pt',padding=True)
def eff(x):
    S=np.abs(np.fft.rfft(x))**2;q=np.fft.rfftfreq(len(x),1/24000);t=10*np.log10(S[(q>1000)&(q<5000)].sum()/S[(q>80)&(q<1000)].sum())
    with torch.no_grad():o=M(**tx,**P(audio=[librosa.resample(x.astype('f4'),orig_sr=24000,target_sr=48000)],sampling_rate=48000,return_tensors='pt')).logits_per_audio[0].numpy()
    return round(float(t),1),round(float(o[:2].mean()-o[2:].mean()),1)
if __name__=='__main__':
    for f in FF:
        x=sf.read(f)[0].astype('f4');r=one(x,'가');print(f.split('/')[-1],'힘(dB,외침점수)',eff(x),'높이',[round(v) for v in r['f0']],'닮음',r['sim'],r['dur'],r['h'][:50])
