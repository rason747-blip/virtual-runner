# 쓰는 법: one.py 새녹음.wav lead-f.mp3 lead.json caught 0 나올폴더 [크기dB]
# 멘트 하나만 바꾼다: 나머지 소리는 mp3 를 다시 줄이지 않도록 파일 뒤에 붙이고 위치만 바꾼다
import sys,json,re,struct,subprocess,numpy as np,soundfile as sf
wav,mp3,js,key,num,out=sys.argv[1:7];num=int(num);V='m' if mp3.split('.')[0].endswith('m') else 'f';F='/home/user/runner-next/friend/';R=24000
s=open('pack.py').read();exec(s[s.index('def trim'):s.index('def sprite')])
x=loud(trim(sf.read(wav)[0]),.11*10**(float(sys.argv[7] if len(sys.argv)>7 else 0)/20));sf.write('st/one.mp3',np.concatenate([np.zeros(6000),x,np.zeros(6000)]).astype('f4'),R,format='MP3',bitrate_mode='CONSTANT',compression_level=.45)
def frames(b):
    i=0;L=[]
    if b[:3]==b'ID3':i=10+(b[6]<<21|b[7]<<14|b[8]<<7|b[9])
    while i+4<=len(b) and b[i]==0xff and b[i+1]&0xe0==0xe0:
        br=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160][b[i+2]>>4];n=72*br*1000//R+(b[i+2]>>1&1);L.append((i,n));i+=n
    return L
def info(b,f):q=b[f[0]:f[0]+f[1]];return next((q.index(t) for t in(b'Xing',b'Info') if t in q),None)
a=bytearray(open('/home/user/virtual-runner/friend/'+mp3+'','rb').read());b=open('st/one.mp3','rb').read();A,Bf=frames(a),frames(b);h=info(a,A[0]);print('머리표',h,len(A),len(Bf),A[-1][0]+A[-1][1]==len(a))
if info(b,Bf[0]) is not None:Bf=Bf[1:]
body=b''.join(b[i:i+n] for i,n in Bf);c=a+body;at=A[0][0]
if h is not None:
    fl=struct.unpack('>I',a[at+h+4:at+h+8])[0];p=at+h+8;print('표시',fl,struct.unpack('>II',a[p:p+8]))
    if fl&1:c[p:p+4]=struct.pack('>I',len(A)-1+len(Bf));p+=4
    if fl&2:c[p:p+4]=struct.pack('>I',len(c)-at);p+=4
    p+=100*bool(fl&4)+4*bool(fl&8);print(bytes(c[p:p+9]));c[p+22]&=0xf0;c[p+23]=0 # 끝에서 잘라 내는 양 0
open(out+'/'+mp3,'wb').write(c)
def dec(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout,'f4')
o,n=dec('/home/user/virtual-runner/friend/'+mp3+''),dec(out+'/'+mp3);print('예전 부분 차이',abs(o[:len(o)-2000]-n[:len(o)-2000]).max(),len(o)/R,len(n)/R)
z=n[len(o)-3000:];q=np.fft.irfft(np.fft.rfft(z,2**19)*np.conj(np.fft.rfft(x,2**19)));k=int(np.argmax(q[:len(z)]))+len(o)-3000;w=n[k:k+len(x)];print('위치',k/R,'원본과 차이 dB',20*np.log10(np.std(w-x)/np.std(x)))
t=open('/home/user/virtual-runner/friend/'+js).read();J=json.loads(t);J[V][key][num]=[round(k/R,3),round(len(x)/R,3)]
assert json.dumps(json.loads(t),ensure_ascii=False,separators=(',',':'))==t.strip();open(out+'/'+js,'w').write(json.dumps(J,ensure_ascii=False,separators=(',',':')))
