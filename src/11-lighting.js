// ---------- time of day ----------
// Four lighting moods (midday, golden hour, sunset, dusk). In "Course default" the clock starts at the course's mood and
// keeps moving while you play, so the sun slowly sets and the city windows switch on one by one. Settings can pin a mood.
// Also: cloud shadows that drift across everything lit by the sun, and the per-frame lens flare inputs.
const Lighting = (() => {
  const PRESETS = {
    day: {
      dir: [-0.15, 0.52, 0.84], sun: 0xffd8a8, sunI: 3.4, hemiSky: 0xc4d2e6, hemiGround: 0x8a7458, hemiI: 0.55,
      top: 0x1b57b8, mid: 0x6fa6e2, fog: 0xcdd8e2, fogSun: 0xdcdcd4, fogD: 0.0032, ground: 0xb9b49e, haze: 0.28,
      sunColor: [1, 0.82, 0.58], cloudLit: [1.08, 1.04, 0.98], cloudDark: [0.56, 0.62, 0.74],
      exposure: 1, env: 0.38, glow: 0.22, lit: 0.07, shade: 0.55, flare: 0.6, tint: [1, 0.86, 0.68],
    },
    golden: {
      dir: [-0.42, 0.3, 0.86], sun: 0xffb26a, sunI: 3.2, hemiSky: 0xb4c0d8, hemiGround: 0x8c6a4a, hemiI: 0.91,
      top: 0x23519e, mid: 0x7fa3d2, fog: 0xc4c6cc, fogSun: 0xeab88c, fogD: 0.0034, ground: 0xb6a284, haze: 0.6,
      sunColor: [1, 0.66, 0.36], cloudLit: [1.18, 0.98, 0.8], cloudDark: [0.52, 0.53, 0.66],
      exposure: 1.02, env: 0.4, glow: 0.38, lit: 0.1, shade: 0.55, flare: 1, tint: [1, 0.74, 0.46],
    },
    sunset: {
      dir: [-0.55, 0.15, 0.82], sun: 0xff8e4e, sunI: 2.7, hemiSky: 0xabb9ec, hemiGround: 0x896456, hemiI: 1.28,
      top: 0x1d2c6a, mid: 0x6e6fae, fog: 0xa898ae, fogSun: 0xf79a62, fogD: 0.0036, ground: 0x987868, haze: 1.05,
      sunColor: [1, 0.5, 0.24], cloudLit: [1.28, 0.74, 0.52], cloudDark: [0.4, 0.34, 0.5],
      exposure: 1.1, env: 0.46, glow: 0.48, lit: 0.3, shade: 0.45, flare: 1.15, tint: [1, 0.6, 0.34],
    },
    // blue hour: the sun sits on the horizon, the sky deepens and most of the city is lit
    dusk: {
      dir: [-0.6, 0.055, 0.8], sun: 0xff7040, sunI: 1.5, hemiSky: 0x93a2cf, hemiGround: 0x716678, hemiI: 1.32,
      top: 0x0b1436, mid: 0x3a3d7c, fog: 0x585a80, fogSun: 0xd77a52, fogD: 0.0038, ground: 0x4c4658, haze: 1.2,
      sunColor: [1, 0.42, 0.2], cloudLit: [0.98, 0.56, 0.48], cloudDark: [0.2, 0.2, 0.32],
      exposure: 1.22, env: 0.55, glow: 0.62, lit: 0.62, shade: 0.18, flare: 0.85, tint: [1, 0.5, 0.3],
    },
  };
  const AUTO = { midway:'golden', putt:'day', royal:'dusk', cinema:'day', picnic:'golden', splash:'day', plaza: 'day', 'loading-dock': 'golden', skatepark: 'sunset', garage: 'day', carwash: 'sunset', mall: 'day', bowling: 'day', barn: 'day', trampoline: 'day', furniture: 'day', airport: 'golden', ramp: 'golden' };
  // A different key, overhead wash and bounce for each interior. Reuse
  // the existing two lights so phone and desktop share the same palette.
  // The fixed time setting and the After Hours art direction take priority.
  const interiors = {
    royal:      [0xffb453,0xaca5ff,0xad496b],
    cinema:     [0xffc274,0x9eb4ff,0x98355a],
    mall:       [0xfff1d8,0xbadfff,0xda946a],
    airport:    [0xffe1b2,0xbddeff,0x859fc0],
    bowling:    [0xffc465,0xbfb4ff,0x923b6a],
    barn:       [0xfff7dd,0xd6ebff,0xb8895a],
    trampoline: [0xffda96,0x95e4ff,0x8d5cbb],
    furniture:  [0xffe9b2,0xd1e2ff,0xb97c42],
    superstore: [0xedffff,0x9dceff,0x618aa9],
    court:      [0xffe9c8,0xcedaff,0xa9633d],
    wedding:    [0xffc67b,0xffdfd9,0xa64c87],
    museum:     [0xdcf8ff,0x9db6ff,0x874bb6],
    funeral:    [0xffcfab,0xb4b7fc,0x86517c],
  };
  Object.assign(AUTO,{scrapyard:'golden',lodge:'day',museum:'day',site:'golden',studio:'sunset',village:'golden',funeral:'sunset',wedding:'golden'});
  // Which way the sun stands at the Road trip venues, in radians around the course (0 is straight ahead, past the
  // landing). The original courses are composed against the light. These are lit over the shoulder, three-quarter
  // on, so walls, props and trees show the camera their sunny side. Colour still follows the time of day.
  const KEYS = {
    splash: 2.25, midway: -2.2, putt: 2.4, picnic: -2.1, studio: 2.05, site: -2.0, village: 2.3, scrapyard: -2.3, lodge: 2.15, cruise: -2.05,
    royal: 2.5, cinema: -2.5, superstore: 2.2, court: -2.2, wedding: 2.4, funeral: -2.4, museum: 2.3,
  };
  const NAMES = { day: 'Midday', golden: 'Golden hour', sunset: 'Sunset', dusk: 'Dusk' };
  const CYCLE = ['day', 'golden', 'sunset', 'dusk'];
  const HEX = ['sun', 'hemiSky', 'hemiGround', 'top', 'mid', 'fog', 'fogSun', 'ground'];
  const ca = new THREE.Color(), cb = new THREE.Color();
  // a preset part-way between two others (colours mixed in linear space)
  function mixP(a, b, f) {
    const out = {};
    for (const k of Object.keys(a)) {
      if (HEX.includes(k)) out[k] = ca.setHex(a[k]).lerp(cb.setHex(b[k]), f).getHex();
      else if (Array.isArray(a[k])) out[k] = a[k].map((v, i) => v + (b[k][i] - v) * f);
      else out[k] = a[k] + (b[k] - a[k]) * f;
    }
    return out;
  }
  // clock 0..3 runs midday → golden → sunset → dusk
  function atClock(t) {
    const i = Math.min(CYCLE.length - 2, Math.floor(Math.max(0, t)));
    return mixP(PRESETS[CYCLE[i]], PRESETS[CYCLE[i + 1]], clamp(t - i, 0, 1));
  }

  // Uniform values shared by every lit material. UniformsUtils.clone copies three's vector/colour classes but passes
  // plain objects through by reference, so one object here feeds every program (three uploads {x,y,z,w} / {r,g,b} as is).
  const cloud = { x: 0, y: 0, z: 0, w: 0 };   // shadow strength, wind time, sunDir.xz / sunDir.y
  const fogSun = { r: 1, g: 1, b: 1 };
  const lit = { x: 0.07, y: 0, z: 0, w: 0 };   // share of city windows switched on
  const cloudTex = (() => {
    const N = 128, data = new Uint8Array(N * N);
    const h = (ix, iy) => {
      const p = Math.sin((ix * 123.34 + iy * 456.21) + Math.sin(ix * 12.9898 + iy * 78.233) * 45.32) * 43758.5453;
      return p - Math.floor(p);
    };
    const vn = (x, y, p) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      let fx = x - ix, fy = y - iy;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const x0 = ((ix % p) + p) % p, x1 = (x0 + 1) % p;
      const y0 = ((iy % p) + p) % p, y1 = (y0 + 1) % p;
      const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      const n = 0.5 * vn(u * 8, v * 8, 8) + 0.25 * vn(u * 16, v * 16, 16) + 0.125 * vn(u * 32, v * 32, 32) + 0.0625 * vn(u * 64, v * 64, 64);
      data[y * N + x] = Math.round(Math.max(0, Math.min(1, n)) * 255);
    }
    const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  })();
  for (const id of ['lambert', 'phong', 'standard', 'physical', 'toon', 'shadow']) {
    Object.assign(THREE.ShaderLib[id].uniforms, { ffCloud: { value: cloud }, ffCloudMap: { value: cloudTex }, ffFogSun: { value: fogSun }, ffLit: { value: lit } });
  }
  const CH = THREE.ShaderChunk;
  CH.shadowmap_pars_vertex = 'varying vec3 vFFWorld;\n' + CH.shadowmap_pars_vertex;
  CH.shadowmap_vertex = `{ vec4 ffW = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    ffW = batchingMatrix * ffW;
  #endif
  #ifdef USE_INSTANCING
    ffW = instanceMatrix * ffW;
  #endif
  vFFWorld = ( modelMatrix * ffW ).xyz; }
` + CH.shadowmap_vertex;
  CH.lights_pars_begin = `uniform vec4 ffCloud, ffLit; uniform sampler2D ffCloudMap; uniform vec3 ffFogSun; varying vec3 vFFWorld;
float ffH( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
// cloud cover sampled where the ray toward the sun leaves this point, drifting with the wind
float ffCloudShade() {
  if ( ffCloud.x <= 0.0 ) return 1.0;
  vec2 q = ( vFFWorld.xz - ffCloud.zw * vFFWorld.y ) * 0.002125 + vec2( 0.006, 0.002125 ) * ffCloud.y;
  float n = texture2D( ffCloudMap, q ).r;
  return 1.0 - ffCloud.x * smoothstep( 0.44, 0.6, n );
}
// fog colour leans toward the sunset glow when looking toward the sun (matches the sky's horizon)
vec3 ffFogTint( vec3 fogC ) {
  vec3 vd = vFFWorld - cameraPosition;
  float side = pow( clamp( dot( normalize( vd.xz + 1e-5 ), normalize( ffCloud.zw + 1e-5 ) ) * 0.5 + 0.5, 0.0, 1.0 ), 3.0 );
  return mix( fogC, ffFogSun, side );
}
` + CH.lights_pars_begin;
  // the course fog gets the same sun-side tint, in lit materials only (unlit ones have no world position varying)
  CH.lights_pars_begin = '#define FF_LIT\n' + CH.lights_pars_begin;
  CH.fog_fragment = CH.fog_fragment.replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', `mix( gl_FragColor.rgb,
  #ifdef FF_LIT
    ffFogTint( fogColor ),
  #else
    fogColor,
  #endif
    fogFactor )`);
  // Level floors mirrored the sun and the accent lights as a white patch, wide enough to hide the landing. Roll a
  // floor's highlight off early. Chrome, glass and rounded props keep a sharp glint.
  const shine = 'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;';
  if (!CH.lights_physical_pars_fragment.includes(shine)) console.warn('floor glare: light chunk changed');
  CH.lights_physical_pars_fragment = CH.lights_physical_pars_fragment.replace(shine, `vec3 ffShine = irradiance * specularBRDF * material.multiScatteringCompensation;
	float ffLevel = smoothstep( 0.86, 0.985, dot( geometryNormal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
	float ffRoll = mix( 9.0, 0.42, ffLevel );
	reflectedLight.directSpecular += ffShine * ( ffRoll / ( ffRoll + dot( ffShine, vec3( 0.2126, 0.7152, 0.0722 ) ) ) );`);
  const hook = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!CH.lights_fragment_begin.includes(hook)) console.warn('cloud shadows: light chunk changed');
  CH.lights_fragment_begin = CH.lights_fragment_begin.replace(hook, hook + '\n\t\tdirectLight.color *= ffCloudShade();');

  const ACCENTS = {
    bowling:    [0xff2f9e, [-6, 4.2, 6], 1.7, 0x35e8ff, [6, 4.2, 12], 1.7],
    trampoline: [0x3beeff, [-6, 5.2, 6], 1.6, 0xbb5cff, [6, 5.2, 12], 1.6],
    museum:     [0x4cfaff, [-5, 4.2, 6], 1.6, 0xff57da, [5, 4.2, 12], 1.6],
    funeral:    [0xffb55c, [0, 4.8, 3], 1.4, 0x9b6eff, [5, 4.4, 12], 1.3],
    royal:      [0xffcb57, [-5, 4.5, 6], 1.6, 0xff4568, [5, 4.5, 13], 1.5],
    cinema:     [0xffbd4d, [0, 5.0, 2], 1.4, 0xd83258, [0, 4.8, 15], 1.3],
    mall:       [0xfff0d4, [-6, 6.5, 6], 1.2, 0x99d9ff, [6, 6.5, 16], 1.2],
    airport:    [0xffe6ba, [-6, 6.0, 8], 1.1, 0x8be2ff, [6, 6.0, 18], 1.1],
    barn:       [0xfff4d6, [-5, 6.5, 6], 1.1, 0xd4ebff, [5, 6.5, 16], 1.1],
  };
  const accentA = typeof THREE !== 'undefined' && THREE.PointLight ? new THREE.PointLight(0xffffff, 0, 26, 1.6) : null;
  const accentB = typeof THREE !== 'undefined' && THREE.PointLight ? new THREE.PointLight(0xffffff, 0, 26, 1.6) : null;
  let accentsAttached = false;
  if (accentA && accentB) accentA.castShadow = accentB.castShadow = false;
  function syncAccentsAttached() {
    if (!accentA || !accentB || typeof scene === 'undefined' || !scene.add) return;
    if (shadeOn && !accentsAttached) { scene.add(accentA, accentB); accentsAttached = true; }
    else if (!shadeOn && accentsAttached) { accentA.intensity = accentB.intensity = 0; scene.remove(accentA, accentB); accentsAttached = false; }
  }
  let flashT = 0, flashDur = 0.25, flashColor = 0xffffff, flashInt = 0;
  const flashPos = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  function flash(pos, color = 0xff7a40, intensity = 2.6, dur = 0.24) {
    if (!accentA || !accentB || !flashPos || (typeof settings !== 'undefined' && settings.motion) || !shadeOn) return;
    flashPos.copy(pos); flashPos.y += 0.35;
    flashColor = color; flashInt = intensity; flashDur = dur; flashT = dur;
    return true;
  }
  function updateAccents(dt, replay=false) {
    if (!accentA || !accentB) return;
    if (!shadeOn) { flashT = accentA.intensity = accentB.intensity = 0; return; }
    if (flashT > 0) flashT = Math.max(0, flashT - dt);
    const preset = ACCENTS[courseId];
    if (preset) {
      const [c1, p1, i1, c2, p2, i2] = preset;
      accentA.color.setHex(c1); accentA.position.set(...p1); accentA.intensity = i1;
      accentB.color.setHex(c2); accentB.position.set(...p2); accentB.intensity = i2;
    } else {
      accentA.intensity = accentB.intensity = 0;
    }
    const motionOff = typeof settings !== 'undefined' && settings.motion;
    const gState = typeof G !== 'undefined' ? G.state : '';
    const guardBusy = typeof Guard !== 'undefined' && Guard.busy;
    const medicBusy = typeof Medic !== 'undefined' && Medic.busy;
    const emergency = !replay && (gState === 'settle' || gState === 'report') && !motionOff && (guardBusy || medicBusy);
    if (emergency) {
      const pulse = Math.sin(performance.now() * 0.009);
      const pos = (guardBusy ? Guard.root : Medic.root)?.position;
      if (pos) {
        accentA.color.setHex(0x2678ff).lerp(ca.setHex(0xff2b3a), .5+.5*pulse);
        accentA.position.set(pos.x, pos.y + 1.8, pos.z);
        accentA.intensity = .65 + 1.55*pulse*pulse;
      }
    }
    if (motionOff) flashT = 0;
    if (flashT > 0) {
      const k = flashT / flashDur;
      accentB.color.setHex(flashColor);
      accentB.position.copy(flashPos);
      accentB.intensity = Math.max(accentB.intensity, flashInt * k*k*(3-2*k));
    }
  }

  function replayLight(flashes=[],time) {
    // Drive actual recorded flashes from the playhead, including reverse seeks.
    flashT=0;
    for(let i=flashes.length-1;i>=0;i--){
      const cue=flashes[i],age=time-cue.time;
      if(age<0)continue;
      if(age<cue.duration && flash(cue.position,cue.color,cue.intensity,cue.duration))
        flashT=cue.duration-age;
      break;
    }
    updateAccents(0,true);
  }
  const facades = new Set();
  function forgetFacade(event) {
    facades.delete(event.target);
    event.target.removeEventListener('dispose', forgetFacade);
  }
  const CLOCK_KEY = 'ff-clock-v1';
  const RATE = 1 / 300, PER_RUN = 0.035, DUSK_HOLD = 3.4;   // one mood step per 5 minutes of play, plus a nudge per run
  let mode = 'auto', courseId = 'plaza', shadeOn = true, current = null, label = 'day';
  let clock = 0, appliedClock = -9, bakedAt = -9, tween = null, newDay = false;
  const sunScreen = new THREE.Vector3(), camDir = new THREE.Vector3();

  // A visual variant can borrow the lighting while preserving the user's sun clock.
  // A fixed time of day always wins. Avoid a second environment bake on quality changes.
  let venue = null, neutral = null;
  const hasVenue = () => mode==='auto' && venue?.id===courseId;
  function venueStyle(p) {
    if (p?.id===venue?.id) return;
    const had = hasVenue();
    venue = p;
    if (neutral && (had || hasVenue())) applyP(neutral, true);
  }
  function applyP(P, bake = true) {
    neutral = P;
    if (hasVenue()) P = venue;
    current = P;
    SUN_DIR.set(...P.dir).normalize();
    const key = KEYS[courseId];
    if (key !== undefined) {
      // High enough that a row of houses or trees shades its own feet and leaves the street in the sun.
      SUN_DIR.y = Math.max(SUN_DIR.y, 0.62);
      const reach = Math.sqrt(1 - SUN_DIR.y ** 2);
      SUN_DIR.x = Math.sin(key) * reach; SUN_DIR.z = Math.cos(key) * reach;
    }
    // The skylight has diffuse fill and a steeper key. Keep its reflection off the
    // line from the upper deck to the fountain, including with shadows disabled.
    const indoor = interiors[courseId];
    if (indoor) { if (key === undefined) SUN_DIR.x -= 0.22; SUN_DIR.y += 0.43; SUN_DIR.normalize(); }
    sun.color.setHex(P.sun); sun.intensity = P.sunI * (indoor ? 0.64 : 1);
    hemi.color.setHex(P.hemiSky); hemi.groundColor.setHex(P.hemiGround); hemi.intensity = P.hemiI + (indoor ? 0.56 : key !== undefined ? 0.3 : 0);
    if (indoor && mode==='auto' && !hasVenue()) {
      sun.color.lerp(ca.setHex(indoor[0]),.55);
      hemi.color.lerp(ca.setHex(indoor[1]),.55);
      hemi.groundColor.lerp(ca.setHex(indoor[2]),.64);
    }
    const U = skyUniforms;
    U.top.value.setHex(P.top); U.mid.value.setHex(P.mid); U.horizon.value.setHex(P.fogSun); U.horizonAway.value.setHex(P.fog);
    U.ground.value.setHex(P.ground); U.hazeK.value = P.haze;
    U.sunColor.value.setRGB(...P.sunColor); U.cloudLit.value.setRGB(...P.cloudLit); U.cloudDark.value.setRGB(...P.cloudDark);
    scene.fog.color.setHex(P.fog); scene.fog.density = P.fogD;
    const fs = ca.setHex(P.fogSun); Object.assign(fogSun, { r: fs.r, g: fs.g, b: fs.b });
    renderer.toneMappingExposure = P.exposure;
    scene.environmentIntensity = P.env;
    grade.uniforms.uFlareTint.value.setRGB(...P.tint);
    for (const m of facades) m.emissiveIntensity = P.glow;
    lit.x = P.lit;
    syncCloud();
    if (bake) bakeEnv();
  }
  function syncCloud() {
    cloud.x = shadeOn && current && !interiors[courseId] ? current.shade * skyUniforms.uCloud.value : 0;
    cloud.z = SUN_DIR.x / SUN_DIR.y; cloud.w = SUN_DIR.z / SUN_DIR.y;
  }
  const startClock = () => CYCLE.indexOf(AUTO[courseId] || 'day');
  function labelFor(t) { return CYCLE[Math.min(3, Math.round(t))]; }
  function setClock(t, bake) { clock = t; appliedClock = t; label = labelFor(t); applyP(atClock(t), bake); if (bake) bakedAt = t; }
  function save() { try { localStorage.setItem(CLOCK_KEY, JSON.stringify({ course: courseId, clock })); } catch {} }
  function refresh() {
    tween = null; newDay = false;
    if (mode === 'auto') {
      let t = startClock();
      try { const s = JSON.parse(localStorage.getItem(CLOCK_KEY)); if (s?.course === courseId && Number.isFinite(s.clock)) t = clamp(s.clock, 0, DUSK_HOLD); } catch {}
      setClock(t, true);
    } else { label = mode; applyP(PRESETS[mode], true); }
  }
  // move the lighting smoothly to clock t over dur seconds
  function glide(t, dur) { tween = { from: current, toT: t, k: 0, dur }; }

  // called every frame with real seconds; `playing` is false in menus and pauses
  function tick(dt, playing, quiet) {
    updateAccents(dt);
    if (hasVenue()) return;
    if (tween) {
      tween.k = Math.min(1, tween.k + dt / tween.dur);
      const e = tween.k * tween.k * (3 - 2 * tween.k);
      clock = tween.toT; label = labelFor(clock);
      // Direct light and the sky keep moving. Refresh the six reflection
      // faces only while idle, never on the approach or during a crash.
      applyP(mixP(tween.from, atClock(tween.toT), e), false);
      if (tween.k >= 1) { tween = null; bakedAt = -9; if (quiet) flush(); }
      return;
    }
    if (mode !== 'auto' || !playing || clock >= DUSK_HOLD) return;
    clock = Math.min(DUSK_HOLD, clock + dt * RATE);
    label = labelFor(clock);
    if (clock >= DUSK_HOLD) newDay = true;
    if (Math.abs(clock - appliedClock) >= 0.0008 || clock >= DUSK_HOLD) setClock(clock, false);
    if (quiet) flush();
  }
  function flush() {
    if (mode !== 'auto' || hasVenue() || tween || Math.abs(clock - bakedAt) <= 0.05) return;
    bakeEnv(); bakedAt = clock; save();
  }
  // a new run nudges the clock on; after dusk the next run starts a new day at the course's own mood
  function nextRun() {
    if (hasVenue()) return null;
    if (mode !== 'auto') return null;
    if (newDay || clock >= DUSK_HOLD) { newDay = false; glide(startClock(), 3); return 'A new day'; }
    glide(Math.min(DUSK_HOLD, clock + PER_RUN), 1.2);
    return null;
  }

  // per frame, just before the grade pass: wind time for the cloud shadows, and where the sun sits on screen
  function beforeGrade() {
    cloud.y = skyUniforms.uTime.value;
    const U = grade.uniforms, P = current || PRESETS.day;
    U.toneMappingExposure.value = renderer.toneMappingExposure;
    // Never let a stale simulation or replay value extrapolate the X-ray
    // blend. A negative weight can turn a dim scene into a white frame.
    U.uXray.value = clamp(U.uXray.value, 0, 1);
    camera.getWorldDirection(camDir);
    // Do not project a sun on the camera plane (w = 0) into the grade shader.
    if (currentQuality === 'stable' || interiors[courseId] || settings.motion || camDir.dot(SUN_DIR) <= 0.001) {
      U.uFlare.value = 0;
      U.uSunUV.value.set(0.5, 0.5);
      return;
    }
    sunScreen.copy(camera.position).addScaledVector(SUN_DIR, 400).project(camera);
    const edge = Math.max(Math.abs(sunScreen.x), Math.abs(sunScreen.y));
    const onScreen = sunScreen.z < 1 ? 1 - THREE.MathUtils.smoothstep(edge, 0.82, 1.12) : 0;
    U.uFlare.value = P.flare * onScreen;
    U.uSunUV.value.set(sunScreen.x * 0.5 + 0.5, sunScreen.y * 0.5 + 0.5);
  }
  const gradeRender = grade.render.bind(grade);
  grade.render = (...args) => { beforeGrade(); gradeRender(...args); };

  return {
    PRESETS, NAMES, cloud, lit, venueStyle,
    get active() { return label; },
    get clock() { return clock; },
    register(m) { facades.add(m); m.addEventListener('dispose', forgetFacade); m.emissiveIntensity = (current || PRESETS.day).glow; return m; },
    registered: m => facades.has(m),
    setMode(m) { const next = PRESETS[m] ? m : 'auto'; if (next === mode && current) return; mode = next; refresh(); },
    course(id) { if (id === courseId && current) return; courseId = id; refresh(); },
    setQuality(q) { shadeOn = q !== 'performance' && q !== 'stable'; syncCloud(); syncAccentsAttached(); },
    setClock(t) { mode = 'auto'; setClock(clamp(t, 0, DUSK_HOLD), true); save(); },
    tick, flush, nextRun, flash, replayLight, restoreLights(){flashT=0;updateAccents(0)}, clearFlash() { flashT = 0; },
  };
})();
Lighting.course('plaza');
