import { homepage as gameHome } from '../package.json';
import { sequenceWebKitShaders } from './modules/webkit-shaders.mjs';
import { drawingRatio } from './modules/render-pacing.mjs';
import { createRunClock } from './modules/run-clock.mjs';
import * as THREE from 'three';
import { seededRandom } from './modules/seeded-random.mjs';
import RAPIER from '@dimforge/rapier3d-compat';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

await RAPIER.init();

// Each course gets a stable physical layout independent of visit order.
const rulesSeed = 'fracture-fest:2.4';
const balanceSeed = new URLSearchParams(location.search).get('balanceSeed');
let layoutRandom = Math.random;
let runRandom = Math.random;
const layoutRange = (lo, hi) => lo + layoutRandom() * (hi - lo);

// ---------- shipped assets ----------
// Models and sounds ship two ways. The offline build (index.html) embeds them as base64 in <script> blocks. The web
// build (dist/) serves them as files beside the page, models as glTF JSON with JPEG textures, and lists them in
// window.__ffFiles. Every loader asks here, so the game runs the same from either build.
const SHIPPED = window.__ffFiles ?? null;
function decodeAsset(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
function embeddedBytes(id) {
  const text = document.getElementById(id)?.textContent.trim();
  return text ? decodeAsset(text).buffer : null;
}
const hasModel = id => !!(document.getElementById(id)?.textContent.trim() || SHIPPED?.models?.[id]);
// parse a model with the caller's loader; null when the build left it out
async function loadModel(loader, id) {
  // the caller adds the model to the scene once it resolves: warm it at the next quiet moment
  try { return await parseModel(loader, id); } finally { Warm.soon(); }
}
async function parseModel(loader, id) {
  const bytes = embeddedBytes(id);
  if (bytes) return loader.parseAsync(bytes, '');
  const url = SHIPPED?.models?.[id];
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`model ${url}: ${response.status}`);
  // The artifact host blocks fetch() of data: URLs, so hand GLTFLoader each embedded buffer as a blob: URL instead.
  const gltf = await response.json(), blobs = [];
  for (const buffer of gltf.buffers ?? []) {
    const match = buffer.uri?.match(/^data:[^;,]*;base64,/);
    if (!match) continue;
    const bytes = decodeAsset(buffer.uri.slice(match[0].length));
    buffer.uri = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
    blobs.push(buffer.uri);
  }
  try { return await loader.parseAsync(gltf, url.slice(0, url.lastIndexOf('/') + 1)); }
  finally { for (const blob of blobs) URL.revokeObjectURL(blob); }
}
// Fetch and decode the sounds needed now first. The remaining effects are
// spread across idle turns so a course change never starts a second download.
let soundFiles = null, soundData = null, soundConsumer = null;
const soundQueue = [], soundUrgent = [], soundPending = new Set(), soundDone = new Set(), soundFailed = new Set();
let soundActive = 0, soundTimer = 0, soundIdle = false;
function soundList() {
  if (soundFiles) return soundFiles;
  const inline = document.getElementById('sfx-data')?.textContent;
  if (inline) {
    try { soundData = JSON.parse(inline); } catch {}
  }
  return soundFiles = soundData ? Object.keys(soundData) : (SHIPPED?.sfx ?? []);
}
async function soundBytes(name) {
  if (soundData) return decodeAsset(soundData[name]).buffer;
  const response = await fetch(`sfx/${name}.mp3`);
  if (!response.ok) throw new Error('Sound unavailable');
  return response.arrayBuffer();
}
function scheduleSounds(delay = 90) {
  if (soundTimer) return;
  soundTimer = setTimeout(() => {
    soundTimer = 0;
    if (typeof requestIdleCallback === 'function') requestIdleCallback(pumpSounds, { timeout: 2000 });
    else pumpSounds();
  }, delay);
}
function pumpSounds() {
  // Urgent work can use three slots. Background work gets one slot and
  // pauses between sounds to leave the main thread free for rendering.
  while (soundActive < (soundUrgent.length ? 3 : 1)) {
    const name = soundUrgent.shift() || (soundIdle && soundQueue.shift());
    if (!name) break;
    if (soundDone.has(name) || soundPending.has(name) || soundFailed.has(name)) continue;
    soundPending.add(name); soundActive++;
    soundBytes(name).then(bytes => soundConsumer(name, bytes)).then(ok => {
      if (ok) soundDone.add(name); else soundFailed.add(name);
    }, () => soundFailed.add(name)).finally(() => {
      soundPending.delete(name); soundActive--;
      if (soundUrgent.length) pumpSounds();
      else if (soundIdle) scheduleSounds();
    });
  }
}
function loadSounds(each, priority = []) {
  soundConsumer = each;
  const files = soundList();
  for (const name of priority) {
    if (!files.includes(name) || soundDone.has(name) || soundPending.has(name) || soundUrgent.includes(name)) continue;
    soundFailed.delete(name);
    soundUrgent.push(name);
  }
  if (!soundIdle && !soundTimer) {
    soundQueue.push(...files);
    soundTimer = setTimeout(() => { soundTimer = 0; soundIdle = true; pumpSounds(); }, 2000);
  }
  pumpSounds();
}

// ---------- small helpers ----------
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const fmt = n => Math.round(n).toLocaleString('en-US');
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
const $ = id => document.getElementById(id);

// ---------- renderer / scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
sequenceWebKitShaders(renderer.getContext(), navigator.userAgent);
// Allocate the composer near its final size even before settings load.
const PR = targetPixelRatio(matchMedia('(pointer: coarse)').matches ? 'performance' : 'balanced');
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
// Spend more of the depth buffer on the course. The closest chase camera
// still clears the cart. Stable trades a little extra near clearance for depth.
// Extra precision on high density displays. The nearest helmet and chase
// camera stay on the visible side of the plane.
const CAMERA_NEAR = devicePixelRatio>=1.5 ? 0.225 : 0.18;
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, CAMERA_NEAR, 900);
camera.position.set(14, 9, 4);

// ---------- sky ----------
// sun comes from the side/front so the main cameras see long shadows and modelled forms
const SUN_DIR = new THREE.Vector3(-0.15, 0.52, 0.84).normalize();
const FOG_COLOR = 0xcdd8e2;
const skyUniforms = {
  top: { value: new THREE.Color(0x1b57b8) }, mid: { value: new THREE.Color(0x6fa6e2) },
  horizon: { value: new THREE.Color(FOG_COLOR) }, horizonAway: { value: new THREE.Color(FOG_COLOR) }, ground: { value: new THREE.Color(0xb9b49e) },
  cloudLit: { value: new THREE.Color(1.08, 1.04, 0.98) }, cloudDark: { value: new THREE.Color(0.56, 0.62, 0.74) }, hazeK: { value: 0.28 },
  sunDir: { value: SUN_DIR }, sunColor: { value: new THREE.Color(1.0, 0.82, 0.58) }, sunBoost: { value: 1 }, uCloud: { value: 1 }, uTime: { value: 0 },
};
// Sky dome: a three-band gradient, warm haze toward the sun, lit cumulus that drift with the wind, high cirrus streaks
// and a sun disc with a soft halo. Clouds are a 2D noise field projected onto a plane overhead.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 top,mid,horizon,horizonAway,ground,sunDir,sunColor,cloudLit,cloudDark; uniform float sunBoost,uCloud,uTime,hazeK; varying vec3 vDir;
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=0.5, s=0.; mat2 r=mat2(0.8,-0.6,0.6,0.8); for(int i=0;i<5;i++){ s+=a*vnoise(p); p=r*p*2.02+vec2(17.1,9.3); a*=0.5; } return s; }
  void main(){ vec3 d=normalize(vDir); float h=d.y;
    float s=max(dot(d,sunDir),0.);
    // horizon colour swings toward the sun (the same weighting the backdrop fog uses, so ridgelines melt into it)
    float side = pow(clamp(dot(normalize(d.xz+1e-5), normalize(sunDir.xz+1e-5))*0.5+0.5, 0., 1.), 3.);
    vec3 hz = mix(horizonAway, horizon, side);
    vec3 col = mix(hz, mid, smoothstep(-0.01,0.14+hazeK*0.1,h)); col = mix(col, top, smoothstep(0.1,0.7,h));
    col += sunColor*pow(s,6.)*hazeK*(1.-smoothstep(0.,0.45,h));          // warm haze on the sun side
    float cov = 0.;
    col = mix(col, ground, (1.0-smoothstep(-0.06,0.0,h)));
    if (h > 0.0 && uCloud > 0.0) {
      vec2 uv = d.xz/(h+0.1);
      vec2 wind = vec2(uTime*0.006, uTime*0.0022);
      vec2 p = uv*0.75 + wind;
      float n = fbm(p);
      cov = smoothstep(0.5, 0.74, n);
      // self-shadowing: denser cloud toward the sun means a darker underside here
      float n2 = fbm(p + normalize(sunDir.xz + 1e-4)*0.09);
      float lit = clamp(0.62 + (n - n2)*5.5, 0., 1.);
      vec3 cc = mix(cloudDark, cloudLit, lit);
      cc = mix(cc, hz*1.04, (1.0 - smoothstep(0.0, 0.22, h))*0.65);                      // far clouds sink into the haze
      cc += sunColor*pow(s,5.)*0.6*(1.0 - smoothstep(0.5,0.74,n));                        // silver lining
      float fade = smoothstep(0.0, 0.16, h);
      col = mix(col, cc, cov*fade*0.95*uCloud);
      float ci = fbm(vec2(uv.x*0.22, uv.y*1.6) + wind*1.8 + 40.);
      col = mix(col, cloudLit*0.95, smoothstep(0.58,0.86,ci)*0.32*fade*(1.-cov)*uCloud);
      cov *= fade*uCloud;
    }
    // the disc hides behind passing cloud (and the lens flare reads that dimming)
    col += sunColor*(pow(s,1800.)*48.*sunBoost*(1.-cov*0.92) + pow(s,90.)*0.55*sunBoost*(1.-cov*0.6) + pow(s,12.)*0.16);
    gl_FragColor=vec4(col,1.); }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), skyMat);
// The dome writes far-plane depth in its vertex shader. Draw it last among
// opaques so solid scenery rejects hidden cloud fragments before shading.
sky.renderOrder = 1000; sky.frustumCulled = false;
scene.add(sky);

// environment lighting rendered from the sky itself (sun reflections toned down)
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat));
let envTarget = null;
function bakeEnv() {   // re-run whenever the sky changes (time of day)
  skyUniforms.sunBoost.value = 0.06;
  const cloud = skyUniforms.uCloud.value; skyUniforms.uCloud.value = 0.6;   // reflections get the gist of the clouds, not this frame's
  const next = pmrem.fromScene(envScene, 0.03);
  skyUniforms.sunBoost.value = 1; skyUniforms.uCloud.value = cloud;
  scene.environment = next.texture;
  envTarget?.dispose(); envTarget = next;
}
// Lighting.course sets all sky uniforms and bakes the initial environment once.
scene.environmentIntensity = 0.38;
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0032);

// ---------- lights ----------
const sun = new THREE.DirectionalLight(0xffd8a8, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 100 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun, sun.target);
// Keep the sun's moving shadow frustum on its texel grid. Shift the light and target
// together so snapping never changes the direction of the light.
const shadowRight = V3(), shadowUp = V3();
function placeSunShadows(center) {
  const cam = sun.shadow.camera, size = sun.shadow.mapSize;
  const stepX = (cam.right - cam.left) / size.x, stepY = (cam.top - cam.bottom) / size.y;
  shadowRight.set(SUN_DIR.z, 0, -SUN_DIR.x).normalize();
  shadowUp.crossVectors(SUN_DIR, shadowRight);
  const x = center.dot(shadowRight), y = center.dot(shadowUp);
  sun.target.position.copy(center)
    .addScaledVector(shadowRight, Math.round(x / stepX) * stepX - x)
    .addScaledVector(shadowUp, Math.round(y / stepY) * stepY - y);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 40);
}

// The directional PCF kernel in three rotates per screen pixel. A fixed angle keeps
// the same five hardware-filtered taps at a world point while the camera moves.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
  .replace('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', 'float phi = 0.0;');

const hemi = new THREE.HemisphereLight(0xc4d2e6, 0x8a7458, 0.55);
scene.add(hemi);

// ---------- post-processing ----------
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, toneMappingExposure: { value: 1.0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uTime: { value: 0 },
    uXray: { value: 0 }, uAber: { value: 0 }, uRadial: { value: 0 }, uFlash: { value: 0 }, uVig: { value: 0.32 }, uSat: { value: 1.06 }, uSlow: { value: 0 },
    uImpactUV: { value: new THREE.Vector2(0.5, 0.5) }, uSpeedLines: { value: 0 },
    uSunUV: { value: new THREE.Vector2(0.5, 0.5) }, uFlare: { value: 0 }, uFlareTint: { value: new THREE.Color(1, 0.8, 0.6) },
    // the x-ray film: Classic Navy unless the Wardrobe picks another (59i-outfits.js)
    uXrayTint: { value: new THREE.Color(0.26, 0.5, 1.0) }, uXrayGlow: { value: new THREE.Color(0.8, 0.92, 1.0) }, uXrayFloor: { value: new THREE.Color(0.006, 0.016, 0.05) },
  },
  // All pixels test the same patch of sun. Sample it on the fullscreen
  // triangle's three vertices and share the result across the screen.
  vertexShader: `uniform sampler2D tDiffuse; uniform vec2 uSunUV; uniform float uFlare, uXray;
  varying vec2 vUv; varying float vFlare;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    float strength = uFlare * (1. - uXray);
    float vis = 0.;
    if (strength > 0.002) {
      for (int i=0;i<9;i++){ vec2 o = vec2(float(i - (i/3)*3) - 1., float(i/3) - 1.)*0.0065;
        float sun = dot(texture2D(tDiffuse, uSunUV + o).rgb, vec3(0.2126,0.7152,0.0722));
        if (sun > 3.) vis += smoothstep(3., 14., sun); }
    }
    vFlare = strength * (vis / 9.);
  }`,
  fragmentShader: `#include <tonemapping_pars_fragment>
  uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime,uXray,uAber,uRadial,uFlash,uVig,uSat,uSlow,uSpeedLines; varying float vFlare; uniform vec2 uSunUV,uImpactUV; uniform vec3 uFlareTint, uXrayTint, uXrayGlow, uXrayFloor; varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec2 c = vUv-0.5; float r = length(c);
    vec2 ic = vUv - uImpactUV; float ir = length(ic);
    vec3 col;
    if (uRadial > 0.001) {
      col = vec3(0.);
      float jit = hash(gl_FragCoord.xy);
      for(int i=0;i<6;i++){ float t=(float(i)+jit)/6.; col += texture2D(tDiffuse, uImpactUV + ic*(1.-uRadial*t*0.048)).rgb; }
      col /= 6.;
    } else {
      col = texture2D(tDiffuse, vUv).rgb;
    }
    if (uAber > 0.001) {
      vec2 off = c*uAber*0.018;
      float amount = clamp(uAber,0.,1.);
      col.r = mix(col.r, texture2D(tDiffuse, vUv+off).r, amount);
      col.b = mix(col.b, texture2D(tDiffuse, vUv-off).b, amount);
    }
    // Grade also runs with bloom off. Keep a bad HDR sample local and keep
    // fractional powers, log contrast and slow-motion highlights in range.
    if (any(isnan(col)) || any(isinf(col))) col = vec3(0.);
    col = clamp(col, 0., 64.);
    float l = dot(col, vec3(0.2126,0.7152,0.0722));
    col = max(mix(vec3(l), col, uSat), 0.);                   // clamp: oversaturation can go negative, and log2 of that is NaN (black)
    col = exp2((log2(col+1e-4)+2.47)*1.08-2.47);              // gentle contrast (pre-tonemap)
    col *= mix(vec3(.96,.99,1.04), vec3(1.04,1.0,.95), smoothstep(.05,.6,l)); // cool shadows, warm highlights
    col = mix(col, col*col*(3.-2.*clamp(col,0.,1.)), uSlow*0.35);
    col *= mix(vec3(1.), vec3(0.94,0.99,1.06), uSlow*0.5);
    // X-ray is off for most frames. The uniform takes the same branch across the screen.
    if (uXray > 0.) {
      // keep broken bones red. They glow pure red (no green or blue at all), which nothing else in a course does:
      // sunlit cones, brick and red shirts all carry some green, so they still go navy
      float hot = smoothstep(0.8, 1.6, col.r) * (1. - smoothstep(0.03, 0.07, max(col.g,col.b)/max(col.r,1e-3)));
      float lt = l/(1.+l);                                          // scene is HDR: compress before the x-ray ramp
      // a dark navy film: the lit scene falls to a dim blue so the glowing skeleton reads against it
      vec3 xr = pow(vec3(lt),vec3(2.4))*0.3*uXrayTint + uXrayFloor;
      xr += smoothstep(2.6,8.0,l)*uXrayGlow*1.05;          // only glowing bones get this bright
      xr *= 1.0 - 0.025 * sin(vUv.y * uRes.y * 0.85);
      col = mix(col, xr, uXray*0.96*(1.-hot));
      // a glowing bone is so bright that tone mapping would bleach it to cream: paint it a fixed, pulsing red
      col = mix(col, vec3(0.7,0.0,0.0)*(0.85 + 0.15*sin(uTime*10.)), hot*uXray);   // a modest pure red: brighter, ACES drifts it to orange
    }
    // lens flare: strength comes from how much of the sun disc is actually visible in this frame,
    // so buildings, the rider and passing clouds all block it
    float fl = vFlare;
    if (fl > 0.) {
      vec2 asp = vec2(uRes.x/uRes.y, 1.);
      vec2 d = (vUv - uSunUV)*asp; float dl = length(d);
      vec3 fc = vec3(0.);
      fc += uFlareTint*(0.3*exp(-dl*14.) + 0.045*exp(-dl*4.));                               // glow
      fc += uFlareTint*0.07*pow(abs(cos((dl > 0. ? atan(d.y,d.x) : 0.)*7.)), 40.)*exp(-dl*6.);                  // starburst
      fc += vec3(0.55,0.72,1.0)*0.4*exp(-abs(d.y)*190.)*exp(-abs(d.x)*2.2);                   // anamorphic streak
      for (int k=0;k<3;k++){ float rr = 0.3 + float(k)*0.012;                                  // thin chromatic ring
        float delta = (dl-rr)*40.; // GLSL pow is undefined inside the ring (negative base).
        fc[k] += 0.05*exp(-delta*delta); }
      vec2 ax = vec2(0.5) - uSunUV;
      for (int k=0;k<6;k++){                                                                    // ghosts toward and past the centre
        float t = k==0?0.32: k==1?0.58: k==2?0.86: k==3?1.22: k==4?1.55: 1.95;
        float rad = k==0?0.035: k==1?0.06: k==2?0.022: k==3?0.1: k==4?0.045: 0.16;
        vec3 gc = k==0?vec3(0.45,0.9,0.55): k==1?vec3(1.0,0.62,0.32): k==2?vec3(0.6,0.7,1.0): k==3?vec3(0.5,0.45,1.0): k==4?vec3(1.0,0.85,0.4): vec3(0.35,0.6,0.9);
        float gd = length((vUv - (uSunUV + ax*t))*asp);
        fc += gc*(1.-smoothstep(rad*0.4, rad, gd))*(k==5?0.035:0.07)*mix(1., uFlareTint.g+0.3, 0.3);
      }
      col += fc*fl;
      col = mix(col, col*0.95 + uFlareTint*0.05, fl*0.3);                                      // veiling glare
    }
    float vig = 1.0 - smoothstep(0.22, 0.95, mix(r, ir, uXray));
    col *= mix(1., vig, uVig + uXray*0.35 + uSlow*0.25);
    if (uSpeedLines > 0.01) {
      float ang = atan(c.y, c.x);
      float streak = pow(abs(sin(ang * 34. + floor(uTime * 18.) * 2.1)), 20.);
      float edgeMask = smoothstep(0.42, 0.86, r);
      col += vec3(0.95, 0.97, 1.0) * streak * edgeMask * uSpeedLines * 0.15;
    }
    col += uFlash*vec3(0.8,0.9,1.0);
    gl_FragColor = vec4( ACESFilmicToneMapping( col ), 1.0 );
    gl_FragColor = sRGBTransferOETF( gl_FragColor );
  }`,
};
// Match the physical drawing buffer exactly. At fractional Retina scales
// EffectComposer otherwise passes fractional dimensions to viewports and FXAA.
const rt = new THREE.WebGLRenderTarget(canvas.width, canvas.height, { type: THREE.HalfFloatType, samples: 0 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(1);
composer.addPass(new RenderPass(scene, camera));
// Reuse the opaque scene depth instead of drawing the entire venue, riders
// and their shadows a second time. The composer can swap its buffers, so
// always take depth from the same buffer as the current frame's colour.
class SceneAO extends GTAOPass {
  setSize(w, h) {
    // AO is a soft lighting term. Keep the scene, depth, HUD and FXAA full size.
    super.setSize(Math.max(1, Math.ceil(w * 0.4)), Math.max(1, Math.ceil(h * 0.4)));
  }
  render(renderer, write, read, dt, mask) {
    if (this.depthTexture !== read.depthTexture) this.setGBuffer(read.depthTexture);
    super.render(renderer, write, read, dt, mask);
  }
}
let gtao = null;
try {
  gtao = new SceneAO(scene, camera, innerWidth, innerHeight, { depthTexture: new THREE.DepthTexture(1, 1) });
  gtao.enabled = false;
  gtao.blendIntensity = 0.9;
  gtao.updatePdMaterial({ radius: 4, samples: 4, rings: 1, radiusExponent: 1 });
  gtao.updateGtaoMaterial({ radius: 0.8, distanceExponent: 1.4, thickness: 1.0, scale: 1.0, samples: 8 });
  composer.addPass(gtao);
} catch (e) { console.warn('GTAO unavailable', e); gtao = null; }
class SoftBloom extends UnrealBloomPass {
  setSize(w, h) {
    super.setSize(Math.max(2, Math.ceil(w / 2)), Math.max(2, Math.ceil(h / 2)));
  }
}
const bloom = new SoftBloom(new THREE.Vector2(Math.ceil(innerWidth / 2), Math.ceil(innerHeight / 2)), 0.32, 0.55, 0.95);
// Do this before the first downsample. One invalid HDR sample can contaminate all
// five blur levels and black out the frame. Keep the normal highlight curve intact.
const bright = bloom.materialHighPassFilter;
bright.fragmentShader = bright.fragmentShader.replace('float v = luminance( texel.xyz );', `
  if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.);
  float v = luminance( texel.xyz );`);
composer.addPass(bloom);
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);
// comic text is drawn after the grade so x-ray / slow-mo colour effects don't muddy it
const overlayScene = new THREE.Scene();
const antialiasPass = new ShaderPass(FXAAShader);
composer.addPass(antialiasPass);
const _composerRender = composer.render.bind(composer);
composer.render = function (deltaTime) {
  _composerRender(deltaTime);
  if (this.renderToScreen && overlayScene.children.some(c => c.visible)) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(overlayScene, camera);
    renderer.autoClear = auto;
  }
};
function syncRenderSize() {
  composer.setSize(canvas.width, canvas.height);
  antialiasPass.uniforms.resolution.value.set(1 / composer.readBuffer.width, 1 / composer.readBuffer.height);
}

let currentQuality;
// anti-aliasing on the phone setting: kept because the iPhone 13 measurement showed it within the 1.49 budget
const PHONE_FXAA = true;
function targetPixelRatio(quality) {
  return drawingRatio(quality, innerWidth, innerHeight, devicePixelRatio);
}
function applyGraphicsQuality(quality) {
  if (currentQuality === quality) return;
  currentQuality = quality;
  const stable = quality === 'stable', high = quality === 'high', lightweight = stable || quality === 'performance';
  camera.near = stable ? 0.3 : CAMERA_NEAR;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(targetPixelRatio(quality));
  renderer.shadowMap.enabled = !lightweight;
  const shadowRes = high ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== shadowRes) {
    sun.shadow.mapSize.set(shadowRes, shadowRes);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  renderer.shadowMap.needsUpdate = true;
  if (gtao) {
    gtao.enabled = high;
    if (high) {
      for (const target of [composer.readBuffer, composer.writeBuffer])
        target.depthTexture ??= new THREE.DepthTexture(target.width, target.height);
    }
  }
  bloom.enabled = !lightweight;
  antialiasPass.enabled = !lightweight || PHONE_FXAA;
  syncRenderSize();
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (currentQuality && currentQuality !== 'adaptive') renderer.setPixelRatio(targetPixelRatio(currentQuality));
  renderer.setSize(innerWidth, innerHeight);
  syncRenderSize();
  grade.uniforms.uRes.value.set(innerWidth, innerHeight);
});

// ---------- procedural textures ----------
const MAXANI = renderer.capabilities.getMaxAnisotropy();
function makeTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAXANI;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeRoughBump(w, h, draw) {
  const t = makeTex(w, h, draw, false);
  t.userData.shared = true;
  return t;
}
const PBR = (() => {
  const rng = seededRandom('ff-pbr-shared');
  const woodGrain = makeRoughBump(256, 512, (g, w, h) => {
    g.fillStyle = '#484848'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = x < 24 || x > w - 24 ? '#c0c0c0' : `rgb(${64 + Math.floor(rng() * 34)},${64 + Math.floor(rng() * 34)},${64 + Math.floor(rng() * 34)})`;
      g.fillRect(x, 0, 15, h);
      g.fillStyle = '#2a2a2a'; g.fillRect(x + 15, 0, 1, h);
    }
  });
  const polishedTile = makeRoughBump(256, 256, (g, w, h) => {
    g.fillStyle = '#444444'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 650; i++) {
      const v = 52 + Math.floor(rng() * 36);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rng() * w, rng() * h, 2 + rng() * 6, 2 + rng() * 6);
    }
    g.fillStyle = '#cfcfcf';
    for (let i = 0; i < w; i += 64) { g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); }
  });
  const wetSheen = makeRoughBump(256, 256, (g, w, h) => {
    g.fillStyle = '#888888'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) {
      const x = rng() * w, y = rng() * h, r = 14 + rng() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, '#181818'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
  return { woodGrain, polishedTile, wetSheen };
})();
function speckle(g, w, h, n, cols, smin = 1, smax = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const s = rand(smin, smax); g.fillRect(Math.random() * w, Math.random() * h, s, s); }
}
function blotch(g, w, h, n, col, rmin, rmax) { // wraps around edges so textures tile
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = rand(rmin, rmax);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const cx = x + ox, cy = y + oy;
      if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }
  }
}
const TX = {};
TX.concrete = makeTex(512, 512, (g, w, h) => {
  g.fillStyle = '#bfb9ae'; g.fillRect(0, 0, w, h);
  blotch(g, w, h, 55, 'rgba(110,98,86,0.10)', 30, 130);
  blotch(g, w, h, 35, 'rgba(255,250,240,0.09)', 20, 90);
  speckle(g, w, h, 32000, ['rgba(80,72,64,.20)', 'rgba(255,255,255,.15)', 'rgba(60,55,50,.12)'], 1, 2.3);
});
TX.concreteBump = makeTex(512, 512, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  blotch(g, w, h, 40, 'rgba(0,0,0,.10)', 20, 90);
  speckle(g, w, h, 42000, ['rgba(0,0,0,.4)', 'rgba(255,255,255,.28)'], 1, 2.6);
}, false);
function paverDraw(bump) {
  return (g, w, h) => {
    const n = 4, s = w / n;
    g.fillStyle = bump ? '#1a1a1a' : '#6f685e'; g.fillRect(0, 0, w, h);
    const cols = ['#cbc3b4', '#bcb3a4', '#d3ccbe', '#c2b8a7', '#b4ab9b'];
    for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) {
      const x = i * s + (j % 2) * s / 2, y = j * s;
      g.fillStyle = bump ? `rgb(${150 + rand(-25, 25) | 0},${150 + rand(-25, 25) | 0},150)` : pick(cols);
      g.beginPath(); g.roundRect(x + 3, y + 3, s - 6, s - 6, 7); g.fill();
    }
    if (!bump) { blotch(g, w, h, 40, 'rgba(90,80,65,.10)', 20, 80); speckle(g, w, h, 18000, ['rgba(70,64,56,.18)', 'rgba(255,255,255,.12)'], 1, 2); }
    else speckle(g, w, h, 20000, ['rgba(0,0,0,.3)', 'rgba(255,255,255,.2)'], 1, 2);
  };
}
TX.pavers = makeTex(512, 512, paverDraw(false));
TX.paversBump = makeTex(512, 512, paverDraw(true), false);
TX.grass = makeTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5f8f3c'; g.fillRect(0, 0, w, h);
  blotch(g, w, h, 45, 'rgba(38,78,22,.28)', 30, 120);
  blotch(g, w, h, 40, 'rgba(175,205,95,.16)', 30, 100);
  g.lineWidth = 1;
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * w, y = Math.random() * h, l = rand(3, 9);
    g.strokeStyle = `hsla(${rand(78, 112)},${rand(35, 62)}%,${rand(22, 50)}%,.75)`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y - l); g.stroke();
  }
});
function brickDraw(bump) {
  return (g, w, h) => {
    g.fillStyle = bump ? '#222' : '#b8ad9c'; g.fillRect(0, 0, w, h);
    const rows = 16, bw = 128, bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * bw / 2;
      for (let c = -1; c < 5; c++) {
        g.fillStyle = bump ? `rgb(${170 + rand(-20, 20) | 0},0,0)` : `hsl(${rand(6, 18)},${rand(36, 55)}%,${rand(30, 42)}%)`;
        g.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    speckle(g, w, h, 22000, bump ? ['rgba(0,0,0,.3)', 'rgba(255,255,255,.2)'] : ['rgba(0,0,0,.16)', 'rgba(255,220,200,.08)'], 1, 2);
    if (!bump) blotch(g, w, h, 30, 'rgba(0,0,0,.08)', 20, 80);
  };
}
TX.brick = makeTex(512, 512, brickDraw(false));
TX.brickBump = makeTex(512, 512, brickDraw(true), false);
TX.denim = makeTex(256, 256, (g, w, h) => {
  g.fillStyle = '#3e5e92'; g.fillRect(0, 0, w, h);
  for (let i = -h; i < w; i += 3) {
    g.strokeStyle = Math.random() < 0.5 ? `rgba(20,30,60,${rand(.1, .25)})` : `rgba(190,205,235,${rand(.06, .16)})`;
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
  }
  blotch(g, w, h, 18, 'rgba(150,175,225,.14)', 15, 60);
  speckle(g, w, h, 6000, ['rgba(255,255,255,.08)', 'rgba(0,0,30,.12)'], 1, 1.5);
});
TX.bark = makeTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a4332'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rand(20, 60) | 0},${rand(14, 40) | 0},10,${rand(.2, .5)})`; g.fillRect(rand(0, w), rand(0, h), rand(2, 5), rand(20, 90)); }
  speckle(g, w, h, 4000, ['rgba(0,0,0,.2)', 'rgba(255,230,200,.08)'], 1, 2);
});
TX.wood = makeTex(256, 256, (g, w, h) => {
  g.fillStyle = '#a86b3c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rand(60, 110) | 0},${rand(30, 60) | 0},20,${rand(.15, .4)})`; g.lineWidth = rand(.5, 2); g.beginPath(); const y = rand(0, h); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rand(-6, 6), w * .6, y + rand(-6, 6), w, y); g.stroke(); }
});
TX.cardboard = makeTex(512, 512, (g, w, h) => {
  g.fillStyle = '#c99d6a'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, ['rgba(90,60,30,.18)', 'rgba(255,240,210,.12)'], 1, 2);
  blotch(g, w, h, 12, 'rgba(120,80,40,.12)', 30, 100);
  g.fillStyle = 'rgba(225,200,150,.85)'; g.fillRect(w * 0.42, 0, w * 0.16, h);
  g.save(); g.translate(w / 2, h * 0.62); g.rotate(-0.06);
  g.fillStyle = '#c0262d'; g.font = 'bold 74px Impact, Arial Black, sans-serif'; g.textAlign = 'center';
  g.fillText('FRAGILE', 0, 0); g.font = 'bold 30px Arial, sans-serif'; g.fillText('▲ THIS SIDE UP ▲', 0, 46);
  g.strokeStyle = '#c0262d'; g.lineWidth = 5; g.strokeRect(-170, -78, 340, 140); g.restore();
});
// office facade: 4 bays x 4 floors per tile (one tile = 12 m), floor bands, mullions, glass that reflects the sky,
// a few warm lit windows; matching roughness (glass smooth) and glow (lit windows only) maps share the layout
{
  const N = 4, cell = 128, lit = [], blind = [], rank = [], tone = [];
  for (let i = 0; i < N * N * 2; i++) { lit.push(Math.random() < 0.07); blind.push(Math.random()); tone.push(Math.random()); }
  // the order windows switch on as it gets dark: the ones drawn lit by day go first
  for (let i = 0; i < N * N * 2; i++) rank.push(lit[i] ? Math.random() * 0.06 : 0.07 + Math.random() * 0.93);
  const layout = (g, w, h, kind) => {
    g.fillStyle = kind === 'color' ? '#c9cbcf' : kind === 'rough' ? '#e6e6e6' : kind === 'rank' ? '#fff' : '#000'; g.fillRect(0, 0, w, h);
    if (kind === 'color') { speckle(g, w, h, 1400, ['rgba(0,0,0,.05)', 'rgba(255,255,255,.06)'], 1, 3); }
    for (let fy = 0; fy < N; fy++) for (let bx = 0; bx < N; bx++) {
      const x = bx * cell + 10, y = fy * cell + 26, ww = cell - 20, wh = cell - 44, k = fy * N + bx;
      if (kind === 'color') {
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx * cell, fy * cell + cell - 14, cell, 14);           // floor band shadow
        const gr = g.createLinearGradient(0, y, 0, y + wh);
        if (lit[k]) { gr.addColorStop(0, '#ffe2a8'); gr.addColorStop(1, '#e9b56a'); }
        else { gr.addColorStop(0, '#d2e2f0'); gr.addColorStop(0.5, '#9db5cc'); gr.addColorStop(1, '#5f7a96'); }
        g.fillStyle = gr; g.fillRect(x, y, ww, wh);
        if (!lit[k] && blind[k] > 0.86) { g.fillStyle = 'rgba(232,234,236,.8)'; g.fillRect(x, y, ww, wh * (0.25 + blind[k] * 0.4)); }
        g.fillStyle = '#80848b'; g.fillRect(x + ww / 2 - 2, y, 4, wh); g.fillRect(x, y + wh * 0.62, ww, 3);  // mullions
        g.strokeStyle = '#6f737a'; g.lineWidth = 4; g.strokeRect(x, y, ww, wh);
      } else if (kind === 'rough') { g.fillStyle = lit[k] ? '#999' : '#4a4a4a'; g.fillRect(x, y, ww, wh); }
      else if (kind === 'rank') { const v = Math.round(rank[k] * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(bx * cell, fy * cell, cell, cell); }
      else {   // every window has a glow colour; the rank map decides which are on. Mostly warm, some cool office light
        g.fillStyle = tone[k] < 0.18 ? '#dfe9ff' : tone[k] < 0.6 ? '#ffd59a' : tone[k] < 0.85 ? '#ffc278' : '#ffe6bd'; g.fillRect(x, y, ww, wh);
        if (!lit[k] && blind[k] > 0.7) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, ww, wh * (0.25 + blind[k] * 0.4)); }
        g.fillStyle = '#000'; g.fillRect(x + ww / 2 - 2, y, 4, wh); g.fillRect(x, y + wh * 0.62, ww, 3);
      }
    }
  };
  TX.windows = makeTex(512, 512, (g, w, h) => layout(g, w, h, 'color'));
  TX.windowsRough = makeTex(512, 512, (g, w, h) => layout(g, w, h, 'rough'), false);
  TX.windowsGlow = makeTex(512, 512, (g, w, h) => layout(g, w, h, 'glow'));
  TX.windowsRank = makeTex(512, 512, (g, w, h) => layout(g, w, h, 'rank'), false);
  TX.windowsRank.minFilter = TX.windowsRank.magFilter = THREE.NearestFilter; TX.windowsRank.generateMipmaps = false;
}
TX.logo = makeTex(256, 192, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center';
  g.font = '900 118px "Bungee", Impact, sans-serif'; g.lineWidth = 12; g.strokeStyle = '#2a1206';
  g.strokeText('206', w / 2, 118); g.fillStyle = '#fff4d6'; g.fillText('206', w / 2, 118);
  g.font = '800 30px Inter, Arial, sans-serif'; g.fillStyle = '#2a1206'; g.fillText('BONES & COUNTING', w / 2, 168);
});
// window glass with blinds: top half = blinds, bottom half = clear dark glass; each window samples a different slice
TX.blinds = makeTex(128, 512, (g, w, h) => {
  g.fillStyle = '#1b2733'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, h * 0.5, 0, h); gr.addColorStop(0, '#22303d'); gr.addColorStop(1, '#2f3f4c'); g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.5);
  for (let y = 0; y < h * 0.5; y += 7) { g.fillStyle = '#d8d0bf'; g.fillRect(0, y, w, 5); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 5, w, 1); }
  g.fillStyle = '#b9b0a0'; g.fillRect(0, h * 0.5 - 6, w, 6);
  g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.6, h * 0.5); g.lineTo(w, h * 0.5); g.lineTo(w * 0.4, h); g.fill();
});
TX.blinds.wrapS = TX.blinds.wrapT = THREE.ClampToEdgeWrapping;
TX.manhole = makeTex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); const c = w / 2;
  g.fillStyle = '#6b6e72'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();          // worn steel rim
  g.fillStyle = '#1e1f21'; g.beginPath(); g.arc(c, c, c - 12, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(c, c, c - 18, 0, 7); g.clip();
  g.fillStyle = '#4a4d51'; for (let y = -c; y < c; y += 16) for (let x = -c; x < c; x += 16) g.fillRect(c + x + 2, c + y + 2, 11, 11);
  g.restore();
  g.fillStyle = '#1e1f21'; g.fillRect(c - 62, c - 30, 124, 56);
  g.fillStyle = '#7a7d81'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('STORM', c, c - 6); g.fillText('DRAIN', c, c + 18);
  speckle(g, w, h, 900, ['rgba(255,255,255,.06)', 'rgba(0,0,0,.2)'], 1, 2);
});
TX.stain = makeTex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = w / 2 + (Math.random() - 0.5) * 90, y = h / 2 + (Math.random() - 0.5) * 90, r = 30 + Math.random() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(30,24,18,.22)'); gr.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
});
TX.noSkate = makeTex(256, 320, (g, w, h) => {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
  const cx = w / 2, cy = 120;
  g.fillStyle = '#222'; // skateboard
  g.beginPath(); g.ellipse(cx, cy, 62, 14, -0.35, 0, 7); g.fill();
  for (const dx of [-36, 36]) { g.beginPath(); g.arc(cx + dx * 0.94, cy + 22 + dx * -0.33, 9, 0, 7); g.fill(); }
  g.strokeStyle = '#d0202a'; g.lineWidth = 16; g.beginPath(); g.arc(cx, cy, 84, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(cx - 59, cy - 59); g.lineTo(cx + 59, cy + 59); g.stroke();
  g.fillStyle = '#222'; g.textAlign = 'center'; g.font = '900 36px Arial'; g.fillText('NO', cx, 248); g.font = '900 25px Arial'; g.fillText('SKATEBOARDING', cx, 280);
  g.font = '700 13px Arial'; g.fillText('OR SHOPPING CARTS', cx, 302);
});
TX.sign = makeTex(1024, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 92px Georgia, "Times New Roman", serif'; g.fillStyle = '#fff'; g.fillText('C I V I C   C E N T E R', w / 2, h / 2 + 4);
});
TX.flag = makeTex(256, 160, (g, w, h) => {
  g.fillStyle = '#1f3c88'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f4f1e8'; g.fillRect(0, h * 0.72, w, h * 0.1);
  g.fillStyle = '#e8b33a'; g.beginPath(); g.arc(w * 0.32, h * 0.38, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1f3c88'; g.beginPath(); g.arc(w * 0.32, h * 0.38, 20, 0, Math.PI * 2); g.fill();
});
TX.bruise = makeTex(128, 128, (g, w, h) => {
  for (let i = 0; i < 6; i++) {
    const x = w / 2 + rand(-14, 14), y = h / 2 + rand(-14, 14), r = rand(26, 48);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(78,22,72,.55)'); gr.addColorStop(0.45, 'rgba(118,38,88,.35)');
    gr.addColorStop(0.8, 'rgba(140,130,50,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
}, true);
TX.scuff = makeTex(128, 128, (g, w, h) => {
  for (let i = 0; i < 5; i++) {
    const x = w / 2 + rand(-16, 16), y = h / 2 + rand(-16, 16), r = rand(22, 46);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(95,84,70,.5)'); gr.addColorStop(1, 'rgba(95,84,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  speckle(g, w, h, 500, ['rgba(60,50,40,.4)'], 1, 2);
}, true);
TX.dot = makeTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
for (const k of ['bruise', 'scuff', 'dot', 'logo', 'sign', 'flag', 'cardboard']) { TX[k].wrapS = TX[k].wrapT = THREE.ClampToEdgeWrapping; }

// ---------- material helpers ----------
const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, ...extra });
