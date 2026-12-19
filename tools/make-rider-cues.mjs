// Regenerate offline with ffmpeg and Rhubarb Lip Sync 1.14 on PATH.
// The phonetic recognizer also handles screams and non-verbal sounds.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { riderLines, riderLaunches } from '../src/modules/rider-lines.mjs';
import { banter, banterKey } from '../src/modules/banter.mjs';

const exec = promisify(execFile);
const tmp = mkdtempSync(join(tmpdir(),'ff-voices-'));
// The original rider speaks from the venue deck. Skip its text-only jokes
// and the witnesses who share this directory with the riders.
const originals = Object.values(banter).flat().filter(q=>q.speaker==='Rider')
  .map(q=>banterKey(q.text)).filter(key=>existsSync('assets/voice/'+key+'.mp3'));
const keys = [...new Set([
  ...Object.entries(riderLines).flatMap(([id,lines])=>[
    ...Object.values(lines).flat().map(text=>banterKey(text)),...riderLaunches[id].map(call=>call.key)
  ]),
  ...originals
])];
const queue = keys.slice(), levels = {};
const reuse = process.argv.includes('--levels-only');
const tracks = reuse ? JSON.parse(readFileSync('src/rider-cues.json','utf8')) : {};
async function convert(){
  while(queue.length) {
    const key=queue.shift(),wav=join(tmp,key+'.wav');
    await exec('ffmpeg',['-nostdin','-loglevel','error','-y','-i','assets/voice/'+key+'.mp3','-ar','16000','-ac','1',wav]);
    const bytes=readFileSync(wav);
    const offset=bytes.indexOf('data')+8;
    const samples=new Int16Array(bytes.buffer,bytes.byteOffset+offset,(bytes.length-offset)/2);
    const rms=[];
    for(let n=0;n<samples.length;n+=640){
      let energy=0;
      for(const sample of samples.subarray(n,n+640)) energy+=sample*sample;
      rms.push(Math.sqrt(energy/640));
    }
    const peak=Math.max(1,...rms);
    levels[key]=rms.map(v=>Math.round(15*Math.sqrt(v/peak)).toString(16)).join('');
    if(reuse)continue;
    const {stdout}=await exec(process.env.RHUBARB || 'rhubarb',['-q','-f','json','-r','phonetic','--threads','1',wav],{timeout:180000});
    const {metadata,mouthCues}=JSON.parse(stdout);
    // Centisecond onset followed by one digit for the shape. X = silence.
    const cues = mouthCues.map(({start,value})=> Math.round(start*100)*10+'XABCDEFGH'.indexOf(value));
    if(!cues.some(n=>n%10)) console.warn('Silent recognition',key);
    tracks[key]=[...cues,Math.round(metadata.duration*100)*10];
    console.log(key,cues.length);
  }
}
try {
  const results=await Promise.allSettled(Array.from({length:3},convert));
  for(const r of results)if(r.status==='rejected')throw r.reason;
  writeFileSync('src/rider-levels.json',JSON.stringify(levels,keys)+'\n');
  if(!reuse) writeFileSync('src/rider-cues.json',JSON.stringify(tracks,keys)+'\n');
} finally { rmSync(tmp,{recursive:true,force:true}); }
