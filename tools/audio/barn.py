"""Build Bulk Barn's original stereo-free room tone and register loop.
Run from repo root with numpy and ffmpeg. No samples or runtime work."""
from pathlib import Path
import subprocess
import numpy as np

rate, duration = 44100, 18
n = rate * duration
rng = np.random.default_rng(180)
t = np.arange(n) / rate
rad = 2 * np.pi


def hiss(center, width, size=n):
    """Periodic filtered noise. The loop always ends one sample before t=0."""
    f = np.fft.rfftfreq(size, 1 / rate)
    response = np.exp(-.5 * ((f - center) / width) ** 2)
    response[f < 48] = 0
    samples = np.fft.irfft(np.fft.rfft(rng.normal(size=size)) * response, n=size)
    return samples / samples.std()


def tone(hz, clock=t):
    return np.sin(rad * hz * clock)


# Refrigeration plant, strip lights and the soft murmur of shoppers
track = .46 * hiss(135, 60) + .16 * tone(120) + .064 * tone(240) + .05 * tone(960)
track += .21 * hiss(650, 360) * (1 + .22 * tone(4/duration)) + .047 * hiss(2360, 1320)
effects = np.zeros(n)


def mix(start, samples):
    i = round(start * rate)
    effects[i:i + len(samples)] += samples


for _ in range(27):
    size = int(rate * rng.uniform(.42, 1.85))
    x = np.arange(size) / rate
    hz = rng.uniform(92, 210)
    pitch = hz * x + .41 * tone(rng.uniform(1, 2), x)
    voice = sum(tone(i, pitch) / (i ** .45) for i in (2, 3, 4, 5, 6))
    mix(rng.uniform(.46, 15.9), .065 * voice * np.sin(np.pi*x/x[-1])**2 * (.72+.28*tone(3.7,x)))

# Uneven little wheels tick faster as a cart rolls past on the tiles
for start, length in [(.35, 4.13), (9.15, 5.65)]:
    size = int(rate * length)
    x = np.arange(size) / rate
    joints = (3.7 * x + .39 * x*x) % 1
    roll = .22 * hiss(264, 120, size) + .096 * hiss(1630, 710, size)
    rattle = np.exp(-joints*14) * (.31*hiss(940, 390, size) + .14*tone(1260, x))
    mix(start, (roll + rattle) * np.sin(np.pi*x/length)**2)

# Two checkout lanes sharing one cavernous hall
for start, hz, ms in [(3.96, 1840, 114), (5.33, 1840, 110), (11.63, 1360, 148), (15.41, 1840, 112)]:
    x = np.arange(round(rate * ms / 1000)) / rate
    attack = np.minimum(1, np.minimum(x, x[-1] - x) * 85)
    mix(start, .32 * (tone(hz, x) + .12*tone(2*hz, x)) * attack)
x = np.arange(int(rate*.94)) / rate
mix(6.57, (.23*hiss(2040, 1060, len(x)) + .13*tone(713, x)) *
    np.sin(np.pi*x/x[-1])**.6 * (.64+.36*tone(54, x)))
# Early reflections and a short diffuse tail, leaving the seam untouched
for delay in [.038, .081, .135, *rng.uniform(.16, .82, 44)]:
    track += np.roll(effects, round(delay*rate)) * (.32 if delay < .16 else .078) * np.exp(-delay*4)
track += effects
track *= 10**(-21/20) / track.std()
assert np.abs(track).max() < .9
path = Path('assets/sfx/amb_barn.mp3')
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
                '-ac', '1', '-i', '-', '-b:a', '48k', str(path)], input=track.astype('<f4').tobytes(), check=True)
decoded = np.frombuffer(subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', str(path),
                                                '-f', 'f32le', '-']), dtype='<f4')
assert decoded.size == n
print('RMS %.1f dB, peak %.3f, seam %.4f' % (20*np.log10(decoded.std()), np.abs(decoded).max(), abs(decoded[-1]-decoded[0])))
