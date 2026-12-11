import sys, subprocess, numpy as np
def load(p, sr=44100):
    b = subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(b, np.float32)
for p in sys.argv[1:]:
    x=load(p); sr=44100; w=sr//2; out=[]
    for i in range(len(x)//w):
        s=np.abs(np.fft.rfft(x[i*w:(i+1)*w]*np.hanning(w))); f=np.fft.rfftfreq(w,1/sr); m=(f>300)&(f<2000)
        out.append(f"{f[m][np.argmax(s[m])]:.0f}")
    print(p.split('/')[-1], ' '.join(out))
