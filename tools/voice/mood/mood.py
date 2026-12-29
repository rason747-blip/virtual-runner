# 문장마다 어떤 감정으로 말할지. 높이는 평소 목소리에서 몇 반음, 크기는 dB
import json
WHO='같이 달리는 이십대 친한 친구가 바로 옆에서 편한 반말로 말한다. 늘 같은 사람의 같은 목소리로. '
MOOD={ # 이름: (말투, 높이, 크기)
'calm':('차분하고 나직하게, 다정하게 다독이듯 천천히',-1.5,-2.5),
'warm':('따뜻하게 힘을 북돋우듯, 진심을 담아',.5,-.5),
'bright':('기분 좋게 웃으며, 밝고 가볍게',2,0),
'wow':('깜짝 놀라 감탄하며, 신나서 목소리가 확 올라가게',4.5,2),
'tease':('씩 웃으며 약 올리듯, 장난스럽고 여유 있게',1.5,0),
'proud':('이겨서 신나고 의기양양하게, 웃음이 터지며',3.5,1.5),
'sore':('져서 분하고 아쉬운 듯, 그래도 웃으며 인정하듯',1.5,.5),
'push':('이를 악물고 힘껏 몰아붙이듯, 다급하고 힘차게',4,2),
'firm':('승부를 거는 진지한 눈빛으로, 낮고 단단하게',-.5,.5),
'plain':('또렷하고 담백하게, 정보를 알려 주듯',0,-.5)}
BY={'start':'bright','far':'tease','close':'wow','side':'calm','pass':'wow','behind':'tease','back':'proud','heart':'calm','tough':'warm','last':'push','done':'warm',
'wait':'warm','pull':'firm','rest':'calm','up':'wow','lower':'calm','raise':'tease','orig':'wow','early':'calm','hill':'firm','top':'bright','stop':'calm','walk':'calm','again':'bright','lost':'plain','found':'bright','easy':'calm','pace':'plain','duel':'tease','go':'push','ten':'push','win':'sore','lose':'proud','skip':'calm','sprint':'push','finwin':'sore','finlose':'proud','chase':'tease','caught':'wow','scoreup':'firm','scoredown':'tease','scoreeven':'firm','revenge':'firm','month':'plain','more':'tease','did':'proud','chunk':'warm','half':'bright','pclimb':'warm','psteady':'warm','pneg':'wow','pstop':'warm','plong':'wow','pfast':'wow','pagain':'warm','pbase':'warm','promise':'bright','comeback':'bright','easyday':'calm','tired':'calm','steady':'plain','bonus':'wow','night':'calm','ghost':'plain','rival':'firm','aheadme':'plain','aheadrv':'plain','behindme':'plain','behindrv':'plain','wins':'plain','losses':'plain','fast':'bright','free':'calm','least':'warm','kms':'plain','dist':'plain','tip':'plain','drift':'firm','closer':'bright','seen':'wow','repgo':'push','represt':'calm','replast':'push','repend':'warm'}
ONE={('start',3):'calm',('far',1):'warm',('far',2):'warm',('far',4):'warm',('far',5):'warm',('close',4):'push',('behind',2):'wow',('behind',4):'sore',('last',1):'warm',('done',1):'calm',('done',3):'calm',('tough',2):'calm',('drift',1):'warm',('seen',2):'firm',('duel',1):'firm',('lose',1):'tease',('closer',2):'tease',('chunk',1):'firm',('did',1):'warm',('bonus',0):'bright'}
F='/home/user/runner-next/friend/'
def lines():
    for n in('sounds','lead'):
        for k,v in json.load(open(F+n+'.json'))['lines'].items():
            for i,t in enumerate(v):yield n,k,i,t,ONE.get((k,i),BY[k])
if __name__=='__main__':
    import collections;L=list(lines());print(len(L),collections.Counter(x[4] for x in L))
