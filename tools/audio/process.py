import sys, subprocess, numpy as np
SR=44100
def load(p, af=None):
    cmd=['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR)]+(['-af',af] if af else [])+['-f','f32le','-']
    return np.frombuffer(subprocess.run(cmd,capture_output=True,check=True).stdout, np.float32).astype(np.float64)
def save(y, out, kbps):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',f'{kbps}k',out],input=y.astype(np.float32).tobytes(),check=True)
def soft(y, knee=0.6):
    a=np.abs(y); o=np.where(a>knee, knee+0.3*np.tanh((a-knee)/0.3), a); return np.sign(y)*o
mode=sys.argv[1]
if mode=='loop':
    src,out=sys.argv[2],sys.argv[3]; x=load(src, sys.argv[4] if len(sys.argv)>4 else None)[:10*SR]
    T=0.089; g=min(T/np.sqrt((x**2).mean()), 1.6/np.abs(x).max()); x=soft(x*g)
    n=9*SR; f=SR; t=np.linspace(0,1,f,endpoint=False)
    y=x[:n].copy(); y[:f]=x[:f]*np.sqrt(t)+x[n:n+f]*np.sqrt(1-t)
    y*=min(1,0.7/np.abs(y).max()) if np.abs(y).max()>0.7 else 1
    save(y,out,48)
    seam=abs(y[-1]-y[0]); hr=np.sqrt((y[:SR//2]**2).mean()); tr=np.sqrt((y[-SR//2:]**2).mean())
    print(out.split('/')[-1], f"gain {g:.1f} rms {20*np.log10(np.sqrt((y**2).mean())):.1f}dB peak {np.abs(y).max():.2f} head {hr:.3f} tail {tr:.3f} jump {seam:.3f}")
else:
    src,out=sys.argv[2],sys.argv[3]
    # PA speaker: band-limit, small hall slap
    x=load(src, 'highpass=f=220,lowpass=f=5200,aecho=0.85:0.6:55|120:0.22|0.12')
    w=441; m=len(x)//w; r=20*np.log10(np.sqrt((x[:m*w].reshape(m,w)**2).mean(1))+1e-12)
    a=np.where(r>-55)[0]; x=x[max(0,a[0]-2)*w:(a[-1]+1)*w]
    x*=0.89/np.abs(x).max(); fo=int(0.06*SR); x[-fo:]*=np.linspace(1,0,fo)
    save(x,out,64); print(out.split('/')[-1], f"dur {len(x)/SR:.2f}")
