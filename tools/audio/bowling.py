"""Build the original (1.71.0) synthesized Gutterball ambience. Run from the repository root.
Requires numpy and ffmpeg. This is an authoring tool only.

Since 1.71.1 the shipped assets/sfx/amb_bowling.mp3 is an ElevenLabs sound effect
(see HANDOFF-1.71.1.md), looped and levelled to match the other course beds. Running
this script overwrites it with the older synthesized loop.
"""
from pathlib import Path
import subprocess
import numpy as np


rate, duration = 44100, 15
rng = np.random.default_rng(613)
n = rate * duration
t = np.arange(n) / rate
rad = 2 * np.pi
track = np.zeros(n)


def band(low, high, length=n):
    # Periodic noise keeps all the background layers smooth across the loop.
    bins = np.fft.rfftfreq(length, 1/rate)
    envelope = np.exp(-.5*((bins - (high + low)/2)/((high - low)/4))**2)
    envelope[bins < 30] = 0
    y = np.fft.irfft(np.fft.rfft(rng.normal(size=length)) * envelope, n=length)
    return y / np.std(y)


def add(start, samples):
    track[(int(start * rate) + np.arange(len(samples))) % n] += samples


# Pinsetter motors, air handlers and an indistinct crowd in the next room.
for f, level in [(60, .1), (120, .07), (240, .035), (351, .016)]:
    track += level * np.sin(rad * f * t + .7*np.sin(rad * t/3))
track += .11*band(45, 230) + .05*band(360, 1550) + .021*band(950, 5350)
for i in range(14):
    f = rng.uniform(220, 540)
    swell = (1+np.sin(rad*t*rng.integers(4, 17)/duration + i))/2
    track += swell**3 * (.04*band(f, f+100) + .022*band(2*f, 2*f+190))


def knock(when, pitch, gain):
    # Hollow shell with bright attack and unevenly spaced overtones.
    u=t[:int(.45*rate)]
    a=band(90, 5700, len(u))*np.exp(-260*u)*.64
    for i, ratio in enumerate([1, 2.62, 4.8, 7.87]):
        a += np.sin(rad*pitch*ratio*u) * np.exp(-(25+6*i)*u)/(1+i*.36)
    add(when, gain * a * (1-np.exp(-3500*u)))


for start, length, volume in [(1.06, 2.48, .94), (8.58, 2.04, .66)]:
    u = t[:int(length*rate)]
    knock(start, 117, .7*volume)
    rolling = .24*band(57, 138, len(u)) + .072*band(160, 430, len(u))
    rolling *= 1+.26*np.sin(rad*(6.5*u - .23*u**2))
    add(start, volume*rolling * np.sin(np.pi*u/length)**.38)
    for k in range(13):
        d=.0 if k==0 else rng.uniform(.033, .21) + .0034*k*k
        knock(start+length+d, rng.uniform(365, 665), volume*rng.uniform(.49, .95)*np.exp(-1.85*d))
    for d in [1.05, 1.31, 2.82]:
        knock(start+length+d, rng.uniform(85, 145), .21)
    u = t[:int(1.75*rate)]
    add(start+length+1.12, np.sin(np.pi*u/1.75)**2 * (.11*band(145, 540, len(u))+.065*np.sin(rad*(124*u+5*u*u))))

for i, f in enumerate([659, 988, 1318]):
    u = t[:rate]
    add(5.3+i*.119, .095*np.sin(rad*u*f)*np.exp(-5*u)*(1-np.exp(-300*u)))

# Circular room response. The last echoes feed the head of the file.
ir = np.zeros(n)
ir[0] = 1
ir[[818, 1422, 2016, 3351]] = [.23, -.155, .12, .093]
ir += .012 * band(45, 4000) * np.exp(-6*t) * (t>.022)
track = np.fft.irfft(np.fft.rfft(track) * np.fft.rfft(ir))
track = np.tanh(track / .79)
track *= 10**(-21/20) / np.std(track)
assert abs(track).max() < .9
output = Path('assets/sfx/amb_bowling.mp3')
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1',
                '-i','-','-b:a','48k',str(output)], input=track.astype('<f4').tobytes(), check=True)
data = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(output),'-f','f32le','-'])
x = np.frombuffer(data, dtype='<f4')
print(f'{len(x)/rate:.2f}s · RMS {20*np.log10(np.std(x)):.2f} dB · peak {np.max(abs(x)):.3f} · seam {abs(x[-1]-x[0]):.3f}')
