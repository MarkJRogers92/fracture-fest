// ================= PHYSICS =================
const GRP = { WORLD: 1, RIDER: 2, CART: 4, PROPS: 8 };
const groups = (member, filter) => ((member & 0xffff) << 16) | (filter & 0xffff);
const RIDER_FULL = groups(GRP.RIDER, GRP.WORLD | GRP.CART | GRP.PROPS | GRP.RIDER);
const RIDER_NOCART = groups(GRP.RIDER, GRP.WORLD | GRP.PROPS | GRP.RIDER);
const RIDER_GHOST = 0;

let world = null, eq = null;
const RB = {};             // rider bodies by part
const riderColliders = [];
const riderByHandle = new Map(), surfByHandle = new Map();
const sphJoints = [], jointByChild = {};
let cartBody = null; const cartHandles = new Set();
const propBodies = [];

function buildPhysics() {
  eq?.free();
  world?.free();
  const start = activeCourse.start;
  world = new RAPIER.World({ x: 0, y: Mutators.gravity(), z: 0 });
  if ('numSolverIterations' in world) world.numSolverIterations = 8;
  eq = new RAPIER.EventQueue(true);
  riderByHandle.clear(); surfByHandle.clear(); riderColliders.length = 0; sphJoints.length = 0; cartHandles.clear(); propBodies.length = 0;
  for (const s of STATIC) {
    s.desc.setCollisionGroups(groups(GRP.WORLD, 0xffff));
    const c = world.createCollider(s.desc); surfByHandle.set(c.handle, s.surf);
    if (s.fragile) s.fragile.collider = c;
  }
  // ---- cart ----
  cartBody = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(start.x, start.y + 0.002, start.z).setCcdEnabled(true).setLinearDamping(0.04).setAngularDamping(Vehicles.current.angularDamping));
  const cg = groups(GRP.CART, GRP.WORLD | GRP.PROPS | GRP.RIDER);
  const cartCols = Vehicles.colliders() ?? [
    [RAPIER.ColliderDesc.ball(0.065).setTranslation(-0.24, 0.065, -0.37), 1], [RAPIER.ColliderDesc.ball(0.065).setTranslation(0.24, 0.065, -0.37), 1],
    [RAPIER.ColliderDesc.ball(0.065).setTranslation(-0.22, 0.065, 0.31), 1], [RAPIER.ColliderDesc.ball(0.065).setTranslation(0.22, 0.065, 0.31), 1],
    [RAPIER.ColliderDesc.cuboid(0.29, 0.012, 0.43).setTranslation(0, 0.46, 0), 7],
    [RAPIER.ColliderDesc.cuboid(0.012, 0.25, 0.44).setTranslation(-0.31, 0.71, 0), 3], [RAPIER.ColliderDesc.cuboid(0.012, 0.25, 0.44).setTranslation(0.31, 0.71, 0), 3],
    [RAPIER.ColliderDesc.cuboid(0.31, 0.25, 0.012).setTranslation(0, 0.71, 0.45), 3], [RAPIER.ColliderDesc.cuboid(0.31, 0.25, 0.012).setTranslation(0, 0.71, -0.45), 3],
    [RAPIER.ColliderDesc.cuboid(0.24, 0.01, 0.32).setTranslation(0, 0.16, 0), 4],
  ];
  for (const [d, m] of cartCols) {
    d.setMass(m).setFriction(m === 1 ? 0.01 : 0.5).setFrictionCombineRule(m === 1 ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average).setRestitution(0.15).setCollisionGroups(cg)
      .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(900);
    const c = world.createCollider(d, cartBody); cartHandles.add(c.handle); surfByHandle.set(c.handle, SURF[Vehicles.current.id] ?? SURF.cart);
  }
  // ---- rider ----
  const root = start.clone().add(RIDER_IN_CART);
  for (const k of ORDER) {
    const P = PARTS[k];
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(root.x + P.bind.x, root.y + P.bind.y - 0.98, root.z + P.bind.z)
      .setLinearDamping(0.02).setAngularDamping(0.25).setCcdEnabled(true));
    const c = P.col;
    const d = c.t === 'ball' ? RAPIER.ColliderDesc.ball(c.r * (k === 'head' ? Mutators.headScale() : 1)) : c.t === 'cap' ? RAPIER.ColliderDesc.capsule(c.hh, c.r) : RAPIER.ColliderDesc.roundCuboid(c.h[0], c.h[1], c.h[2], c.r);
    d.setMass(P.mass).setFriction(0.75).setRestitution(Mutators.bounce() ?? 0.06).setCollisionGroups(RIDER_GHOST)
      .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(P.mass * 110);
    if (Mutators.bounce()) d.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
    const col = world.createCollider(d, b);
    riderByHandle.set(col.handle, k); riderColliders.push(col); RB[k] = b;
  }
  for (const k of ORDER) {
    const P = PARTS[k]; if (!P.parent) continue;
    const a1 = P.J.clone().sub(PARTS[P.parent].bind), a2 = P.J.clone().sub(P.bind);
    let j;
    if (P.type === 'rev') {
      j = world.createImpulseJoint(RAPIER.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 }), RB[P.parent], RB[k], true);
      j.setLimits(P.lim[0], P.lim[1]);
      jointByChild[k] = { type: 'rev', j, lim: P.lim.slice() };
    } else {
      j = world.createImpulseJoint(RAPIER.JointData.spherical(a1, a2), RB[P.parent], RB[k], true);
      const rec = {
        type: 'sph', j, p: RB[P.parent], c: RB[k], child: k,
        childAxis: P.bind.clone().sub(P.J).normalize(), coneAxis: V3(...P.cone).normalize(),
        swing: P.swing, twist: P.twist,
        kc: PARTS[P.parent].mass / (PARTS[P.parent].mass + P.mass), kp: P.mass / (PARTS[P.parent].mass + P.mass),
      };
      sphJoints.push(rec); jointByChild[k] = rec;
    }
    j.setContactsEnabled(false);
  }
  // ---- props ----
  Dressing.ensure();   // a course's set-dressing props are added to its prop list the first time its world is built
  for (const pr of PROPS) {
    if (pr.arcadeOnly && isSafety()) { pr.mesh.visible = false; continue; }
    if (pr.dress && !Dressing.wants(pr.dress)) continue;   // set-dressing props get a body only when placed
    if (pr.matClear) { pr.mesh.visible = !SafetyMat.covers(pr.pos); if (!pr.mesh.visible) continue; }
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, pr.rotY, 0));
    // kinematic props (the parkade's moving car) are driven by their course each physics step
    const b = world.createRigidBody((pr.kinematic ? RAPIER.RigidBodyDesc.kinematicPositionBased() : pr.fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(pr.pos.x, pr.pos.y, pr.pos.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinearDamping(0.05).setAngularDamping(0.3));
    for (const c of pr.colliders) {
      const desc = c.d().setMass(c.m).setFriction(c.friction ?? 0.7).setRestitution(c.rest ?? 0.2).setCollisionGroups(groups(GRP.PROPS, 0xffff));
      if (c.restMax) desc.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);   // a mattress stays springy against the rider's dead limbs
      if (c.frictionMin) desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);   // a wet floor stays slick whatever slides on it
      const col = world.createCollider(desc, b);
      surfByHandle.set(col.handle, pr.surf);
    }
    propBodies.push({ b, mesh: pr.mesh, kinematic: pr.kinematic, dress: pr.dress, pr });
  }
  Wreck.setup();
  ChainReaction.setup();
  DriveKit.setup();
  Dressing.attach();   // ties the placed set-dressing props to their bodies
  Destruction.reset();
}

// The ground outside the course joins the world only when a rider or cart comes within a metre of the edge, or is
// already past it. Adding it any sooner would change every run: even a distant collider alters how a tumble plays out.
// Three courses have floors that run on underneath the drawn hills, so the foot of a hill counts as the edge too.
const outfieldIn = new WeakSet();
function enterOutfield(w, ...bodies) {
  const field = courseGroup.userData.outfield;
  if (!field || outfieldIn.has(w)) return;
  const leaving = body => {
    const { x, y, z } = body.translation(), landAt = courseGroup.userData.landAt;
    const hill = landAt && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => landAt(x + i, z + k) > 0);
    if (!hill && field.floors.some(([x0, x1, z0, z1]) => x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1)) return false;
    return y < Math.max(field.top, landAt?.(x, z) ?? field.top) + 2.5;
  };
  if (!bodies.some(leaving)) return;
  outfieldIn.add(w);
  // Loose props that already dropped past the edge stay gone. New ground would throw them back up.
  w.forEachRigidBody(b => { if (b.isDynamic() && b.translation().y < field.top - 0.5) b.setEnabled(false); });
  for (const desc of field.ground) {
    const { handle } = w.createCollider(desc.setCollisionGroups(groups(GRP.WORLD, 0xffff)));
    if (w === world || !surfByHandle.has(handle)) surfByHandle.set(handle, field.surf);
  }
}

function setRiderGroups(g) { for (const c of riderColliders) c.setCollisionGroups(g); }

// soft cone + twist limits for ball joints (Rapier's JS ball joint has no limits)
const _a = V3(), _r = V3(), _ax = V3(), _w = V3(), _qp = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qrel = new THREE.Quaternion();
function applyJointLimits(h, tone, joints = sphJoints) {
  if (!(h > 0) || !Number.isFinite(h)) return;
  for (const J of joints) {
    const rp = J.p.rotation(), rc = J.c.rotation();
    _qp.set(rp.x, rp.y, rp.z, rp.w); _qc.set(rc.x, rc.y, rc.z, rc.w);
    _a.copy(J.childAxis).applyQuaternion(_qc); _r.copy(J.coneAxis).applyQuaternion(_qp);
    const wp = J.p.angvel(), wc = J.c.angvel();
    _w.set(wc.x - wp.x, wc.y - wp.y, wc.z - wp.z);
    let dvx = 0, dvy = 0, dvz = 0;
    const ang = _a.angleTo(_r);
    if (ang > J.swing) {
      _ax.crossVectors(_a, _r);
      if (_ax.lengthSq() < 1e-10) {
        // At a full fold the cross product vanishes. Continue any existing
        // swing, or pick a stable perpendicular if the joint is stationary.
        _ax.copy(_w).addScaledVector(_a, -_w.dot(_a));
        if (_ax.lengthSq() < 1e-10) {
          if (Math.abs(_a.y) < .9) _ax.set(-_a.z, 0, _a.x);
          else _ax.set(_a.y, -_a.x, 0);
        }
      }
      _ax.normalize();
      const along = _w.dot(_ax), target = (ang - J.swing) * .25 / h;
      if (along < target) { const d = target - along; dvx += _ax.x * d; dvy += _ax.y * d; dvz += _ax.z * d; }
    }
    _qrel.copy(_qp).invert().multiply(_qc);
    const proj = _qrel.x * J.childAxis.x + _qrel.y * J.childAxis.y + _qrel.z * J.childAxis.z;
    let tw = 2 * Math.atan2(proj, _qrel.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
    if (Math.abs(tw) > J.twist) {
      const sgn = tw > 0 ? -1 : 1;
      const along = _w.dot(_a) * sgn, target = (Math.abs(tw) - J.twist) * 0.25 / h;
      if (along < target) { const d = (target - along) * sgn; dvx += _a.x * d; dvy += _a.y * d; dvz += _a.z * d; }
    }
    // a little muscle tone: damp relative spin so limbs flail with weight instead of spinning freely
    const k = Math.min(1, tone * h);
    dvx -= _w.x * k; dvy -= _w.y * k; dvz -= _w.z * k;
    // Avoid a propelling correction after extreme extension (a hard snag
    // on a rail). Scale the pair together to preserve the reaction torque.
    const mag2=dvx*dvx+dvy*dvy+dvz*dvz;
    if(mag2>65*65){const scale=65/Math.sqrt(mag2);dvx*=scale;dvy*=scale;dvz*=scale}
    if (dvx || dvy || dvz) {
      J.c.setAngvel({ x: wc.x + dvx * J.kc, y: wc.y + dvy * J.kc, z: wc.z + dvz * J.kc }, true);
      J.p.setAngvel({ x: wp.x - dvx * J.kp, y: wp.y - dvy * J.kp, z: wp.z - dvz * J.kp }, true);
    }
  }
}

const _cq = new THREE.Quaternion(), _cp = V3();
function cartTransform() {
  const t = cartBody.translation(), r = cartBody.rotation();
  _cp.set(t.x, t.y, t.z); _cq.set(r.x, r.y, r.z, r.w);
}
function poseRiderInCart(jiggle = 0, pose = SEAT_POSE) {
  cartTransform();
  const root = RIDER_IN_CART.clone().applyQuaternion(_cq).add(_cp);
  solvePose(root, _cq, pose);
  const v = cartBody.linvel();
  for (const k of ORDER) {
    const o = FK[k], b = RB[k];
    b.setTranslation({ x: o.p.x, y: o.p.y + (k === 'head' ? jiggle : 0), z: o.p.z }, false);
    b.setRotation({ x: o.q.x, y: o.q.y, z: o.q.z, w: o.q.w }, false);
    b.setLinvel(v, false); b.setAngvel({ x: 0, y: 0, z: 0 }, false);
  }
}
function loosenJoint(child, amount) {
  const J = jointByChild[child]; if (!J) return;
  if (J.type === 'rev') { J.lim = [J.lim[0] - amount, J.lim[1] + amount]; J.j.setLimits(J.lim[0], J.lim[1]); }
  else { J.swing = Math.min(3.0, J.swing + amount); J.twist = Math.min(3.0, J.twist + amount * 0.8); }
}
