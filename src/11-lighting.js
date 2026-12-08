// ---------- time of day ----------
// Three lighting moods (midday, golden hour, sunset). Each course has a default; Settings can force one.
// Also: cloud shadows that drift across everything lit by the sun, and the per-frame lens flare inputs.
const Lighting = (() => {
  const PRESETS = {
    day: {
      dir: [-0.15, 0.52, 0.84], sun: 0xffd8a8, sunI: 3.4, hemiSky: 0xc4d2e6, hemiGround: 0x8a7458, hemiI: 0.55,
      top: 0x1b57b8, mid: 0x6fa6e2, fog: 0xcdd8e2, fogSun: 0xdcdcd4, fogD: 0.0032, ground: 0xb9b49e, haze: 0.28,
      sunColor: [1, 0.82, 0.58], cloudLit: [1.08, 1.04, 0.98], cloudDark: [0.56, 0.62, 0.74],
      exposure: 1, env: 0.38, glow: 0.22, shade: 0.55, flare: 0.6, tint: [1, 0.86, 0.68],
    },
    golden: {
      dir: [-0.42, 0.3, 0.86], sun: 0xffb26a, sunI: 3.2, hemiSky: 0xb4c0d8, hemiGround: 0x8c6a4a, hemiI: 0.62,
      top: 0x23519e, mid: 0x7fa3d2, fog: 0xc4c6cc, fogSun: 0xeab88c, fogD: 0.0034, ground: 0xb6a284, haze: 0.6,
      sunColor: [1, 0.66, 0.36], cloudLit: [1.18, 0.98, 0.8], cloudDark: [0.52, 0.53, 0.66],
      exposure: 1.02, env: 0.4, glow: 0.38, shade: 0.55, flare: 1, tint: [1, 0.74, 0.46],
    },
    sunset: {
      dir: [-0.55, 0.15, 0.82], sun: 0xff8e4e, sunI: 2.7, hemiSky: 0x9a9ccc, hemiGround: 0x7c5242, hemiI: 0.8,
      top: 0x1d2c6a, mid: 0x6e6fae, fog: 0xa898ae, fogSun: 0xf79a62, fogD: 0.0036, ground: 0x987868, haze: 1.05,
      sunColor: [1, 0.5, 0.24], cloudLit: [1.28, 0.74, 0.52], cloudDark: [0.4, 0.34, 0.5],
      exposure: 1.1, env: 0.46, glow: 0.65, shade: 0.45, flare: 1.15, tint: [1, 0.6, 0.34],
    },
  };
  const AUTO = { plaza: 'day', 'loading-dock': 'golden', skatepark: 'sunset', garage: 'day', carwash: 'sunset', ramp: 'golden' };
  const NAMES = { day: 'Midday', golden: 'Golden hour', sunset: 'Sunset' };

  // Uniform values shared by every lit material. UniformsUtils.clone copies three's vector/colour classes but passes
  // plain objects through by reference, so one object here feeds every program (three uploads {x,y,z,w} / {r,g,b} as is).
  const cloud = { x: 0, y: 0, z: 0, w: 0 };   // shadow strength, wind time, sunDir.xz / sunDir.y
  const fogSun = { r: 1, g: 1, b: 1 };
  for (const id of ['lambert', 'phong', 'standard', 'physical', 'toon', 'shadow']) {
    Object.assign(THREE.ShaderLib[id].uniforms, { ffCloud: { value: cloud }, ffFogSun: { value: fogSun } });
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
  CH.lights_pars_begin = `uniform vec4 ffCloud; uniform vec3 ffFogSun; varying vec3 vFFWorld;
float ffH( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float ffN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( ffH( i ), ffH( i + vec2( 1, 0 ) ), f.x ), mix( ffH( i + vec2( 0, 1 ) ), ffH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
// cloud cover sampled where the ray toward the sun leaves this point, drifting with the wind
float ffCloudShade() {
  if ( ffCloud.x <= 0.0 ) return 1.0;
  vec2 q = ( vFFWorld.xz - ffCloud.zw * vFFWorld.y ) * 0.017 + vec2( 0.048, 0.017 ) * ffCloud.y;
  float n = 0.5 * ffN( q ) + 0.25 * ffN( q * 2.03 + vec2( 17.1, 9.3 ) ) + 0.125 * ffN( q * 4.1 + vec2( 3.7, 41.2 ) ) + 0.0625 * ffN( q * 8.3 + vec2( 29.0, 5.0 ) );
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
  const hook = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!CH.lights_fragment_begin.includes(hook)) console.warn('cloud shadows: light chunk changed');
  CH.lights_fragment_begin = CH.lights_fragment_begin.replace(hook, hook + '\n\t\tdirectLight.color *= ffCloudShade();');

  const facades = new Set();
  let mode = 'auto', courseId = 'plaza', active = null, shadeOn = true;
  const sunScreen = new THREE.Vector3(), camDir = new THREE.Vector3();

  function apply(name) {
    const P = PRESETS[name] || PRESETS.day;
    active = name;
    SUN_DIR.set(...P.dir).normalize();
    sun.color.setHex(P.sun); sun.intensity = P.sunI;
    hemi.color.setHex(P.hemiSky); hemi.groundColor.setHex(P.hemiGround); hemi.intensity = P.hemiI;
    const U = skyUniforms;
    U.top.value.setHex(P.top); U.mid.value.setHex(P.mid); U.horizon.value.setHex(P.fogSun); U.horizonAway.value.setHex(P.fog);
    U.ground.value.setHex(P.ground); U.hazeK.value = P.haze;
    U.sunColor.value.setRGB(...P.sunColor); U.cloudLit.value.setRGB(...P.cloudLit); U.cloudDark.value.setRGB(...P.cloudDark);
    scene.fog.color.setHex(P.fog); scene.fog.density = P.fogD;
    const fs = new THREE.Color(P.fogSun); Object.assign(fogSun, { r: fs.r, g: fs.g, b: fs.b });
    renderer.toneMappingExposure = P.exposure;
    scene.environmentIntensity = P.env;
    grade.uniforms.uFlareTint.value.setRGB(...P.tint);
    for (const m of facades) m.emissiveIntensity = P.glow;
    syncCloud();
    bakeEnv();
  }
  function syncCloud() {
    const P = PRESETS[active] || PRESETS.day;
    cloud.x = shadeOn ? P.shade * skyUniforms.uCloud.value : 0;
    cloud.z = SUN_DIR.x / SUN_DIR.y; cloud.w = SUN_DIR.z / SUN_DIR.y;
  }
  const pick = () => mode === 'auto' ? (AUTO[courseId] || 'day') : mode;
  function refresh() { const want = pick(); if (want !== active) apply(want); }

  // per frame, just before the grade pass: wind time for the cloud shadows, and where the sun sits on screen
  function beforeGrade() {
    cloud.y = skyUniforms.uTime.value;
    const U = grade.uniforms, P = PRESETS[active] || PRESETS.day;
    camera.getWorldDirection(camDir);
    sunScreen.copy(camera.position).addScaledVector(SUN_DIR, 400).project(camera);
    const facing = camDir.dot(SUN_DIR);
    const edge = Math.max(Math.abs(sunScreen.x), Math.abs(sunScreen.y));
    const onScreen = facing > 0 && sunScreen.z < 1 ? THREE.MathUtils.smoothstep(1.12, 0.82, edge) : 0;
    U.uFlare.value = P.flare * onScreen;
    U.uSunUV.value.set(sunScreen.x * 0.5 + 0.5, sunScreen.y * 0.5 + 0.5);
  }
  const gradeRender = grade.render.bind(grade);
  grade.render = (...args) => { beforeGrade(); gradeRender(...args); };

  return {
    PRESETS, NAMES, cloud,
    get active() { return active; },
    register(m) { facades.add(m); m.emissiveIntensity = (PRESETS[active] || PRESETS.day).glow; return m; },
    setMode(m) { mode = PRESETS[m] ? m : 'auto'; refresh(); },
    course(id) { courseId = id; refresh(); },
    setQuality(q) { shadeOn = q !== 'performance'; syncCloud(); },
    apply,
  };
})();
Lighting.course('plaza');
