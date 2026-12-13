"""Build the rider-only bank from the matching cast's recordings (NumPy, ffmpeg, Node)."""
import json
from pathlib import Path
import subprocess
import numpy as np

root = Path(__file__).resolve().parents[2]
source = (root/'src/50b-sfx.js').read_text()
calls = json.loads(source.split('const launchCalls = ',1)[1].split('];',1)[0]+']')
roles = json.loads(subprocess.check_output(['node','--input-type=module','-e', """
import {banter,banterKey} from './src/modules/banter.mjs';
console.log(JSON.stringify(Object.fromEntries(Object.values(banter).flat()
  .filter(q=>q.speaker==='Rider').map(q=>[banterKey(q.text),q.text]))));
"""],cwd=root))
efforts = json.loads(subprocess.check_output(['node','-e',
    'console.log(JSON.stringify(Object.values('+source.split('const efforts = ',1)[1].split('};',1)[0]+'})))']))
rate=24000
slot=round(rate*1.6)
short=round(rate*.6)
bank=np.zeros(slot*len(calls)+short*len(efforts),dtype='<f4')

def cut(key,start,end):
    assert key in roles, key
    raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(root/'assets/voice'/f'{key}.mp3'),
                                 '-ar',str(rate),'-ac','1','-f','f32le','-'])
    part=np.frombuffer(raw,dtype='<f4')[round(start*rate):round(end*rate)].copy()
    assert abs(len(part)-(end-start)*rate) < .013*rate, key
    return part

def sustain(x,n):
    # Match the waveform at overlapping seams to lengthen a stressed vowel
    # without changing vocal pitch or bringing in adjacent consonants.
    hop=480
    y=np.zeros(n+2*hop)
    y[:2*hop]=x[:2*hop]
    fade=.5-.5*np.cos(np.linspace(0,np.pi,hop))
    for i in range(hop,n,hop):
        mid=round(i*(len(x)-2*hop)/n)
        lo=max(0,mid-240)
        hi=min(len(x)-2*hop,mid+240)
        ref=y[i:i+hop]
        frames=x[lo:hi+hop]
        corr=np.correlate(frames,ref)
        energy=np.convolve(frames**2,np.ones(hop),'valid')
        start=lo+np.argmax(corr/np.sqrt(energy+1e-10))
        y[i:i+hop]=ref*(1-fade)+x[start:start+hop]*fade
        y[i+hop:i+2*hop]=x[start+hop:start+2*hop]
    return y[:n]

def put(offset,x,level,tail):
    x[:240]*=np.linspace(0,1,240)
    x[-tail:]*=np.linspace(1,0,tail)
    x*=min(level/np.sqrt(np.mean(x**2)),.82/np.max(np.abs(x)))
    bank[offset:offset+len(x)]=x

for i,(key,start,end,role,line) in enumerate(calls):
    assert role=='Rider' and line in roles[key] and end-start<=1.6, key
    put(i*slot,cut(key,start,end),.125,480)
for i,(key,start,end,duration,_,_) in enumerate(efforts):
    assert 0 < duration < .6
    x=sustain(cut(key,start,end),round(rate*duration))
    put(len(calls)*slot+i*short,x,.164,round(rate*.055))
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(rate),'-ac','1','-i','-',
                '-codec:a','libmp3lame','-q:a','4','-map_metadata','-1',str(root/'assets/sfx/rider_v1.mp3')],
               input=bank.tobytes(),check=True)
