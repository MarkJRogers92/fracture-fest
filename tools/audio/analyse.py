import sys, subprocess, numpy as np
def load(p, sr=44100):
    b = subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(b, np.float32)
for p in sys.argv[1:]:
    x = load(p); sr=44100
    w = int(sr*0.5); n=len(x)//w
    rms = np.sqrt((x[:n*w].reshape(n,w)**2).mean(1))
    sp = np.abs(np.fft.rfft(x[:sr*8])); f=np.fft.rfftfreq(min(len(x),sr*8),1/sr)
    cent = (sp*f).sum()/sp.sum()
    db = 20*np.log10(rms+1e-9)
    # silence head/tail at -45dB (10ms frames)
    w2=441; m=len(x)//w2; r2=np.sqrt((x[:m*w2].reshape(m,w2)**2).mean(1)); act=np.where(20*np.log10(r2+1e-9)>-45)[0]
    head = act[0]*0.01 if len(act) else -1; tail=(m-act[-1])*0.01 if len(act) else -1
    print(f"{p.split('/')[-1]:16s} dur {len(x)/sr:5.2f} peak {np.abs(x).max():.2f} rms {np.sqrt((x**2).mean()):.3f} cv {rms.std()/rms.mean():.2f} min/max dB {db.min():6.1f}/{db.max():6.1f} cent {cent:6.0f} head {head:.2f} tail {tail:.2f}")
