// Cosmetic consequences recorded in sim time. No colliders, score changes or
// draws from the physics RNG. The replay slider and the live camera share draw().
const CrashKit = (() => {
  const live = [], skins = [];
  const feet = ['footL', 'footR'];
  const clothes = new Set(['pelvis', 'chest', 'thighL', 'thighR', 'shinL', 'shinR', 'upperArmL', 'upperArmR']);
  const dirty = V3(), spin = new THREE.Quaternion(), up = V3(0, 1, 0);
  let shown = null, count = 0, still = false;
  const quiet = () => settings.motion || settings.impactDetail === 'standard';
  // A mismatch reads immediately from a chase camera.
  const socks = {
    footL: [std(0xffde57, 0.94), std(0xf25939, 0.94)],
    footR: [std(0x55fbea, 0.94), std(0x6278ed, 0.94)],
  };

  // A tiny paint layer on the actual skinned surface. Unlike a rigid decal
  // this follows elbows and knees without hovering or fighting for depth.
  function bind(mesh, bindings) {
    const { geometry, material } = mesh;
    const { position, skinIndex } = geometry.attributes;
    const paint = new THREE.Uint8BufferAttribute(new Uint8Array(position.count * 4), 4, true);
    const dampness = new THREE.Uint8BufferAttribute(new Uint8Array(position.count), 1, true);
    geometry.setAttribute('wear', paint.setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('dampness', dampness.setUsage(THREE.DynamicDrawUsage));
    const prev = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|wear-water';
    material.onBeforeCompile = function (sh, renderer) {
      prev.call(this, sh, renderer);
      sh.vertexShader = 'attribute vec4 wear; attribute float dampness; varying vec4 vWear; varying float vDamp;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear; vDamp = dampness;');
      sh.fragmentShader = 'varying vec4 vWear; varying float vDamp;\n' +
        sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          vec3 smear = mix(vWear.rgb, vWear.rgb * vec3(.45,.51,.58), vDamp);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.35,.44,.54), vDamp);
          diffuseColor.rgb = mix(diffuseColor.rgb, smear, vWear.a);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= 1. - .52*vDamp;');
    };
    // Dominant bind bone, mapping the intervening spine / toe joints onto
    // their nearest driven parent. Cache the groups only once per glTF.
    const byBone = new Map(bindings.map(({ part, bone }) => [bone, part]));
    const parts = mesh.skeleton.bones.map(b => {
      while (b && !byBone.has(b)) b = b.parent;
      return byBone.get(b);
    });
    const zones = {};
    for (let i = 0; i < position.count; i++) {
      const p = V3().fromBufferAttribute(position, i);
      const part = p.y < 0.14 ? (p.x > 0 ? 'footL' : 'footR') : parts[skinIndex.getX(i)];
      if (!clothes.has(part) && !feet.includes(part)) continue;
      const zone = zones[part] ??= { box: new THREE.Box3(), indices: [] };
      zone.box.expandByPoint(p); zone.indices.push(i);
    }
    for (const z of Object.values(zones)) z.center = z.box.getCenter(V3());
    skins.push({ zones, position, rest: position.array.slice(), paint, dampness, shod: true });
    shown = null;
  }

  function dress(skin, events) {
    const { zones, position, rest, paint, dampness } = skin;
    paint.array.fill(0); dampness.array.fill(0);
    if (!skin.shod) { position.array.set(rest); position.needsUpdate = true; skin.shod = true; }
    for (const ev of events) {
      const zone = zones[ev.part];
      if (!zone) continue;
      const c = zone.center;
      for (const i of zone.indices) {
        const x = rest[3 * i], y = rest[3 * i + 1], z = rest[3 * i + 2];
        if (ev.kind === 'shoe') {
          // The sock is smaller than the trainer. Taper to zero at the cuff
          // so the moving ankle remains joined to the shin.
          const amount = clamp((0.14 - y) * 20, 0, 1);
          if (!amount) continue;
          position.setXYZ(i, lerp(x, c.x, amount * 0.25), y + 0.018 * amount, lerp(z, c.z, amount * 0.16));
          const toe = z - c.z > 0.055 || (z - c.z < -0.066 && y < 0.055);
          const color = socks[ev.part][Number(toe)].color;
          paint.setXYZW(i, color.r, color.g, color.b, amount);
          skin.shod = false;
        } else if(ev.kind === 'soak') {
          // A cool, darker version of the actual fabric print. Break the
          // water line up a little around the cuff rather than a sharp seam.
          const a = clamp(.68+(c.y-y)*2.4+.1*Math.sin(x*113+z*22),.21,.94);
          // Keep water separate from dirt so a wet sleeve can still scuff
          // and the print shows through regardless of event order.
          dampness.setX(i, a);
        } else {
          // The impact direction lives in the limb's frame, so a slide on
          // the back can't cover the front of the shirt with road rash.
          const d = dirty.set(x, y, z).sub(c);
          if (ev.part.startsWith('upperArm')) d.set(d.y, ev.part.endsWith('L') ? -d.x : d.x, d.z);
          const facing = clamp(0.46 + d.dot(ev.dir) * 4.6, 0, 1);
          const grit = 0.65 + 0.19 * Math.sin(101 * y + 73 * z) + 0.16 * Math.cos(198 * x - 87 * y);
          const prior = paint.getW(i);
          const layer = facing * grit * ev.force * (grit > .92 ? .6 : 1);
          if (layer < .01) continue;
          const alpha = Math.min(.97, Math.max(prior, layer) + .42 * Math.min(prior, layer));
          if (alpha <= prior) continue;
          // Pale grit on dark trousers, earth or asphalt in the smear.
          if (grit > 0.92) paint.setXYZW(i, 0.52, 0.43, 0.30, alpha);
          else paint.setXYZW(i, ev.grass ? 0.062 : 0.056, ev.grass ? 0.110 : 0.039, 0.022, alpha);
        }
      }
    }
    if (!skin.shod) position.needsUpdate = true;
    paint.needsUpdate = dampness.needsUpdate = true;
  }

  // Merge each loose item into a single draw, reusing the actual tread, hubs,
  // sole, laces and panels. No new shaders or geometry on the impact frame.
  function loose(name, pieces) {
    const geometry = mergeGeometries(pieces.map(([source, tint, matrix]) => {
      const g = source.index ? source.toNonIndexed() : source.clone();
      if (matrix) g.applyMatrix4(matrix);
      const length = g.attributes.position.count;
      const colors = new THREE.BufferAttribute(new Float32Array(length * 3), 3);
      for (let i = 0; i < length; i++) colors.setXYZ(i, tint.r, tint.g, tint.b);
      g.setAttribute('color', colors);
      return g;
    }));
    const item = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.64 }));
    item.name = name; item.castShadow = true; item.visible = false;
    scene.add(item);
    Look.contact.add(item, name.startsWith('lost-caster') ? 0.11 : 0.16, name, { rest: name.startsWith('lost-caster') ? 0.026 : 0.052 });
    return item;
  }
  const sneakers = {}, uppers = {};
  const upperColor = { meshy: new THREE.Color(0x302e30), patient: new THREE.Color(0x535d6a), classic: CM.shoe.color };
  for (const [id, info] of Object.entries(tripoRiders)) upperColor[id] = new THREE.Color(info.shoe);
  for (const part of feet) {
    const meshes = uppers[part] = RV[part].flesh.slice();
    sneakers[part] = loose('lost-' + part, meshes.map(m => {
      m.updateMatrix();
      return [m.geometry, m.material.color, m.matrix];
    }));
  }
  const wheel = loose('lost-caster', cartWheels.map(m => [m.geometry, m.material.color]));
  const secondWheel = loose('lost-caster-left', cartWheels.map(m => [m.geometry, m.material.color]));
  function dressFoot(part, lost) {
    if (lost) {
      // Keep the rider's shoe colour on the upper while the laces and
      // outsole stay bright enough to read when the shoe spins away.
      const item = sneakers[part], colors = item.geometry.attributes.color;
      const shade = upperColor[MeshyRider.active ? MeshyRider.skin : 'classic'];
      if (item.userData.shade !== shade) {
        const size = m => m.geometry.index?.count ?? m.geometry.attributes.position.count;
        const n = size(uppers[part][0]) + size(uppers[part][1]);
        for (let i = 0; i < n; i++) colors.setXYZ(i, shade.r, shade.g, shade.b);
        colors.needsUpdate = true; item.userData.shade = shade;
      }
    }
    uppers[part].forEach((m, i) => {
      if (i < 2) {
        m.userData.mat = lost ? socks[part][i] : CM.shoe;
        if (!G.xrayOn) m.material = m.userData.mat;
        m.scale.x = lost ? 0.85 : 1;
      } else m.visible = !lost;
    });
  }

  // One arc, one smaller rebound, then a settling spin. Solve the landing
  // against the course height once per item, including the sloped courses.
  function toss(kind, part, body, offset, speed, side) {
    const from = V3().copy(offset).applyQuaternion(body.rotation()).add(body.translation());
    const velocity = body.linvel(), wheel = kind === 'wheel';
    const vx = clamp(velocity.x * 0.24, -2, 2) + side * (wheel ? 2.7 : 1.8);
    const vz = clamp(velocity.z * 0.32, -3, 3) + (wheel ? 1.2 : 0.6);
    const vy = clamp(2.6 + speed * 0.19, 3.8, 6.1);
    let floor, land = 1;
    for (let k = 0; k < 4; k++) {
      const t = drift(land + 0.12);
      const y = groundAt(from.x + vx * t, from.z + vz * t);
      floor = (Number.isFinite(y) ? y : -25) + (wheel ? 0.026 : 0.052);
      land = (vy + Math.sqrt(vy * vy + 19.62 * Math.max(0, from.y - floor))) / 9.81;
    }
    const final = new THREE.Quaternion().setFromAxisAngle(up, side * 2.2);
    if (wheel) final.multiply(qE(0, 0, Math.PI / 2));
    live.push({ kind, part, time: G.simT, from, start: new THREE.Quaternion().copy(body.rotation()), final,
      vx, vz, land, floor, axis: V3(1, side * 0.44, -0.34).normalize(), turn: side * (wheel ? 27 : 11) });
  }
  const drift = t => (1 - Math.exp(-0.78 * t)) / 0.78;
  function fly(item, ev, age) {
    const { land, floor, from, vx, vz } = ev, t = Math.min(age, land);
    const bounce = clamp((age - land) / 0.34, 0, 1), d = drift(t + 0.12 * bounce);
    const y = lerp(from.y, floor, t / land) + 4.905 * t * (land - t) + 0.57 * bounce * (1 - bounce);
    item.position.set(from.x + vx * d, y, from.z + vz * d);
    item.quaternion.copy(ev.start).premultiply(spin.setFromAxisAngle(ev.axis, ev.turn * (t + bounce * 0.1))).slerp(ev.final, bounce);
    item.visible = true;
  }

  function soak(part) {
    if(!clothes.has(part) || live.some(e=>e.kind==='soak'&&e.part===part))return;
    live.push({kind:'soak',part,time:G.simT});
  }
  function impact(part, v, surf, point, dir, tier) {
    if (v < 3.8 || isSafety()) return;
    const worn = clothes.has(part) && live.filter(e => e.kind === 'scuff' && e.part === part);
    // The several solver contacts in a single tumble leave one scuff.
    if (worn && worn.length < 4 && (!worn.length || G.simT - worn.at(-1).time >= .3)) {
      const local = dir.clone().applyQuaternion(new THREE.Quaternion().copy(RB[part].rotation()).invert());
      live.push({ kind: 'scuff', part, time: G.simT, dir: local, force: clamp(v / 10, 0.45, 1), grass: !!surf.grass });
    }
    if (quiet()) return;
    const threshold = /^(shin|foot)/.test(part) ? 6.5 : tier >= 4 ? 9 : 11;
    if (v < threshold) return;
    const foot = 'foot' + (partSide(part) || (dir.x > 0 ? 'L' : 'R'));
    if (live.some(e => e.kind === 'shoe' && (e.part === foot || G.simT - e.time < .24))) return;
    toss('shoe', foot, RB[foot], V3(), v, foot === 'footL' ? 1 : -1);
    live.at(-1).contact = point.clone();
  }
  function clang(v) {
    if (v < 6.5 || quiet() || isSafety() || Vehicles.current.id !== 'cart') return;
    const first = live.find(e => e.kind==='wheel');
    if(first && (G.simT-first.time<.3 || v<11 || live.some(e=>e.part==='leftCaster')))return;
    const [x, z] = cartWheelPositions.at(first?-2:-1);
    toss('wheel', first?'leftCaster':'cart', cartBody, V3(x, CART_WHEEL_RADIUS, z), v, first?-1:1);
  }

  // A sharp reaction rolls along the stands. Recompute it on a backwards
  // seek too, without replaying a sound or advancing a crowd animation.
  function wave(time, events = live) {
    if (quiet()) return null;
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i];
      if (time - e.time > 1.05) break;
      if (e.time <= time && (e.kind==='wheel'||e.kind==='shoe')) return e;
    }
    return null;
  }

  function draw(time = G.simT, events = live) {
    const replay = events !== live;
    if (replay) Crowd.update(0, time, events);
    else if (shown && shown !== live) Crowd.update(0);
    let n = 0;
    while (n < events.length && events[n].time <= time) n++;
    if (events !== shown || count !== n || still !== quiet()) {
      still = quiet();
      const active = events.slice(0, n).filter(e => !still || e.kind === 'scuff' || e.kind==='soak');
      for (const skin of skins) dress(skin, active);
      for (const part of feet) {
        sneakers[part].visible = false;
        dressFoot(part, active.some(e => e.kind === 'shoe' && e.part === part));
      }
      wheel.visible = secondWheel.visible = false;
      const lost = active.filter(e => e.kind === 'wheel').length;
      for (const m of cartWheels) m.count = cartWheelPositions.length - lost;
      shown = events; count = n;
    }
    if (still) return;
    for (let i = 0; i < n; i++) {
      const ev = events[i];
      if (ev.kind === 'shoe') fly(sneakers[ev.part],ev,time-ev.time);
      else if (ev.kind === 'wheel') fly(ev.part==='leftCaster'?secondWheel:wheel,ev,time-ev.time);
    }
  }
  let carried = [];
  function carry() { carried = live.filter(e => e.kind === 'scuff').map(e => ({ ...e, time: -1 })); }
  function clearCarry() { carried = []; }
  function reset() { live.length = 0; if (carried.length) live.push(...carried); draw(); }
  return { bind, impact, soak, clang, draw, reset, carry, clearCarry, wave, get events() { return live.slice(); } };
})();
