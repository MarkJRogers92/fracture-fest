// Capture the final sources at Three's shaderSource boundary, including
// lighting, rim, expression, wear, skinning, Three's preamble and all includes.
import * as THREE from 'three/src/Three.js';
import {WebGLProgram} from 'three/src/renderers/webgl/WebGLProgram.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const extract=(file,from,to)=>{
  const src=readFileSync(new URL('../../src/'+file,import.meta.url),'utf8');
  const a=src.indexOf(from), b=src.indexOf(to,a);
  if(a<0||b<0)throw Error('Missing shader hook in '+file);
  return src.slice(a,b);
};
const ctx={THREE,console};
runInNewContext(extract('11-lighting.js','const cloud = {','const facades ='),ctx);
const rim=runInNewContext(extract('12-look.js','const sunTint =','const rimTree')+'rim',ctx);
const rigFace=runInNewContext(extract('35-meshy-rider.js','const expression =','const skinnedVertex =')+'rigFace',ctx);
const wear=runInNewContext(extract('59q-crash-kit.js','function bind(mesh','// Dominant bind bone')+'}\nbind',ctx);
export function programs(patient){
  const mat=rim(new THREE.MeshStandardMaterial(),{strength:.3});
  const {features}=rigFace(mat,patient);
  wear({material:mat,geometry:new THREE.BoxGeometry()});
  const sh={...THREE.ShaderLib.standard,uniforms:{}};
  mat.onBeforeCompile(sh,{});
  const out={features:features.value.toArray()};
  const gl={VERTEX_SHADER:'vertex',FRAGMENT_SHADER:'fragment',createShader:k=>k,createProgram:()=>({}),
    shaderSource(k,source){out[k]=source},compileShader(){},attachShader(){},linkProgram(){},bindAttribLocation(){}};
  const options={...sh,precision:'highp',shaderType:'MeshStandardMaterial',shaderName:'Rider',defines:{STANDARD:''},
    map:true,mapUv:'uv',skinning:true,doubleSided:true,opaque:true,outputColorSpace:THREE.SRGBColorSpace,
    toneMapping:THREE.NoToneMapping,numDirLights:1,numHemiLights:1,numClippingPlanes:0,numClipIntersection:0,
    numSpotLights:0,numPointLights:0,numSunLights:0,numRectAreaLights:0,numSpotLightMaps:0,numLightProbeGrids:0,
    numSunLightShadows:0,numSpotLightShadows:0,numSpotLightShadowsWithMaps:0,numDirLightShadows:0,numPointLightShadows:0};
  new WebGLProgram({getContext:()=>gl},'rider',options,{});
  return out;
}

import {fileURLToPath} from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify([programs(false),programs(true)]));
}
