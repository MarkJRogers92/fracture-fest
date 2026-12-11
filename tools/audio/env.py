import sys, subprocess, numpy as np
def load(p, sr=44100):
    b = subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(b, np.float32)
for p in sys.argv[1:]:
    x=load(p); w=22050; n=len(x)//w
    r=20*np.log10(np.sqrt((x[:n*w].reshape(n,w)**2).mean(1))+1e-9)
    pk=np.abs(x[:n*w].reshape(n,w)).max(1)
    clip=(np.abs(x)>0.98).sum()
    print(p.split('/')[-1], 'clip', clip, ' '.join(f"{v:.0f}" for v in r), '| pk', ' '.join(f"{v:.2f}" for v in pk))
