import sys, subprocess, numpy as np
def load(p, sr=44100):
    b = subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(b, np.float32)
for p in sys.argv[1:]:
    x=load(p); sr=44100; w=2205; n=len(x)//w
    e=np.sqrt((x[:n*w].reshape(n,w)**2).mean(1))
    # modulation spectrum of 50ms envelope
    E=np.abs(np.fft.rfft(e-e.mean())); f=np.fft.rfftfreq(n,0.05)
    i=np.argmax(E[2:])+2
    # strongest tonal line
    S=np.abs(np.fft.rfft(x*np.hanning(len(x)))); F=np.fft.rfftfreq(len(x),1/sr)
    k=np.argsort(S[F>100])[-3:]; tones=F[F>100][k]
    print(p.split('/')[-1], f"mod peak {f[i]:.2f}Hz strength {E[i]/E[1:].mean():.1f}x", "tones", np.round(tones), f"tonal {S[F>100].max()/np.median(S[F>100]):.0f}x")
