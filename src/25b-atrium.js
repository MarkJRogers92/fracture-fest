// Final Sale's fountain. The surface shades only the pool, with no reflection camera or
// screen-space pass. All positions are world-space so the ripples stay put during a pan.
function mallWater() {
  const water = std(0x149fba, 0.26, 0.1, { transparent: true, opacity: 0.77, depthWrite: false, envMapIntensity: 0.9 });
  water.onBeforeCompile = sh => {
    sh.uniforms.poolTime = Mall.clock;
    sh.uniforms.poolHit = Mall.poolHit;
    sh.uniforms.poolCenter = { value: new THREE.Vector2(MALL_FOUNTAIN.x, MALL_FOUNTAIN.z) };
    sh.fragmentShader = 'uniform float poolTime; uniform vec3 poolHit; uniform vec2 poolCenter;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 pPool = vFFWorld.xz - poolCenter;
        float radiusPool = length(pPool);
        float swell = sin(pPool.x * 9. + poolTime * 2.) * sin(pPool.y * 11. - poolTime * 2.6);
        float rings = sin(radiusPool * 22. - poolTime * 7. + 0.8 * swell);
        vec2 fold = abs(pPool);
        if (fold.y > fold.x) fold = fold.yx;
        float falls = min(length(fold-vec2(2.25,0.)), length(fold-vec2(1.591)));
        float foam = (1.-smoothstep(0.05,0.42,falls)) * (0.8+0.2*swell);
        float wave = length(vFFWorld.xz - poolHit.xy) - poolHit.z * 2.7;
        float impact = (1. - smoothstep(.04,.36,abs(wave))) * (1.-smoothstep(.4,2.4,poolHit.z));
        float edge = smoothstep(2.95,3.32,radiusPool);
        totalEmissiveRadiance += vec3(.015,.19,.26) * (.82 + .21*swell + .16*rings + edge);
        totalEmissiveRadiance += vec3(.55,.96,1.) * (foam + impact + .24*smoothstep(1.45,2.,swell+rings));`);
  };
  water.customProgramCacheKey = () => 'mall-ripples';
  return water;
}

function mallJets(F) {
  const streams = [];
  // Eight ballistic arcs from a brass manifold, plus fine upward sprays.
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 4 + (i < 8 ? 0 : 0.22), wide = i < 8;
    const radius = wide ? 2.25 : 0.58, height = wide ? 1.24 : (i % 2 ? 1.75 : 2.18);
    const path = new THREE.QuadraticBezierCurve3(V3(0, 0.71, 0),
      V3(Math.cos(a) * radius * 0.5, height * 2 + 0.56, Math.sin(a) * radius * 0.5),
      V3(Math.cos(a) * radius, F.water, Math.sin(a) * radius));
    const tube = new THREE.TubeGeometry(path, 16, wide ? 0.038 : 0.031, 5);
    const uv = tube.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) + i * 0.31);
    streams.push(tube);
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: Mall.clock },
    vertexShader: `varying vec2 flow;
      void main(){ flow=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float time; varying vec2 flow;
      void main(){
        float k=.5+.5*sin(flow.x*29.-time*10.+sin(flow.y*6.28));
        gl_FragColor=vec4(mix(vec3(.24,.72,.92),vec3(.94,1.22,1.4),k),.49+.37*k);
      }`,
  });
  const spray = new THREE.Mesh(mergeGeometries(streams), mat);
  spray.position.set(F.x, 0, F.z);
  courseGroup.add(spray);
}

function mallAtrium({ teal, gold, wood, leaf }) {
  // Reuse material buckets along both balconies, around the pool and under the skylight.
  const pink = std(0xe2457b, 0.45, 0, { emissive: 0xff2365, emissiveIntensity: 1.15 });
  const mint = std(0x86efe7, 0.4, 0, { emissive: 0x34efd9, emissiveIntensity: 1.35 });
  const detail = (geo, mat) => addStatic(geo, mat, { cast: false, receive: false });
  const beam = (x, y, z, w, h, d, mat, roll = 0) => detail(xf(new THREE.BoxGeometry(w, h, d), x, y, z, 0, 0, roll), mat);
  const F = MALL_FOUNTAIN;
  for (const [r, width, mat] of [[3.52, 0.045, gold], [3.89, 0.055, teal], [4.08, 0.11, teal], [4.32, 0.045, gold]]) {
    const y = r < 3.7 ? 0.83 : 0.012;
    detail(xf(new THREE.RingGeometry(r - width, r + width, 80), F.x, y, F.z, -Math.PI / 2), mat);
  }
  for (const [r, y, mat] of [[3.735, 0.46, mint], [3.742, 0.31, teal], [0.37, 0.68, gold]]) {
    detail(xf(new THREE.CylinderGeometry(r, r, 0.085, 64, 1, true), F.x, y, F.z), mat);
  }
  for (const side of [-1, 1]) {
    const x = side * MALL_BALCONY_X;
    beam(x, 4.98, 2.5, 0.14, 0.4, 49, teal);
    beam(x - side * 0.08, 5.1, 2.5, 0.04, 0.069, 49, mint);
    beam(x - side * 0.08, 4.69, 2.5, 0.04, 0.074, 49, pink);
    for (let z = -18; z < 27; z += 8) {
      for (const [y, h, mat] of [[0.24, 0.48, teal], [0.52, 0.08, gold], [4.34, 0.13, mint], [4.61, 0.35, teal]]) {
        detail(xf(new THREE.CylinderGeometry(0.337, 0.337, h, 16), x + side * 0.3, y, z), mat);
      }
    }
    for (let z = -29; z <= 26; z += 10) {
      beam(side * 12.1, 10.08, z, 4.8, 0.26, 0.22, teal, -side * 0.5);
      beam(side * 12.1, 9.88, z, 4.8, 0.075, 0.12, mint, -side * 0.5);
    }
    beam(side * 9.96, 11.28, -1, 0.12, 0.12, 65.8, pink);
    // Inlaid racing stripes echo the gallery lighting. Leave the launch line clear.
    for (const offset of [0, 0.27]) {
      beam(side * (4.9 + offset), 0.009, 4, offset ? 0.1 : 0.23, 0.008, 45, offset ? gold : teal);
      beam(side * (3.6 + offset), MALL_TOP + 0.01, -28, offset ? 0.09 : 0.18, 0.008, 11.8, offset ? gold : teal);
    }
    // Corner palms grow out of the existing planters, outside the riding surface.
    for (const z of [3.5, 18.5, 23.5]) {
      const tx = side * 7.6;
      beam(tx, 0.69, z, 1.62, 0.115, 2.62, teal);
      detail(xf(new THREE.CylinderGeometry(0.09, 0.16, 2.5, 9), tx, 2, z), wood);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + z, len = i % 2 ? 1.25 : 0.96, rise = i % 2 ? 0.54 : 0.94;
        const pts = [], idx = [];
        for (let k = 0; k <= 5; k++) {
          const f = k / 5, w = 0.2 * Math.sin(f * Math.PI) + 0.01;
          const h = rise * Math.sin(f * 2.9) - f * (i % 2 ? 0.57 : 0.06);
          pts.push(f * len, h - w * 0.62, -w, f * len, h, 0, f * len, h - w * 0.62, w);
          if (k) for (let j = 0; j < 2; j++) {
            const b = k * 3 + j;
            idx.push(b - 3, b - 2, b, b, b - 2, b + 1);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        g.setIndex(idx); g.computeVertexNormals();
        addStatic(xf(g, tx, 3.2, z, 0, a), leaf, { cast: false });
      }
    }
  }
}
