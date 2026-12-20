// ================= SIGNATURE VENUE CHAIN-REACTION GIMMICKS =================
// Adds one high-payoff interactive environmental trigger to flatter venues
// during active runs (never during aim, Safety, Tutorial, or Stunt Circuit).
const Gimmicks = (() => {
  function trigger(pos, title, sub, pts, color) {
    RUN.gimmick = { title, pts };
    RUN.score += pts;
    HUD.card(title, sub, color, pts, 1);
    HUD.pop(title, sub);
    spawnText(pos.clone().setY(pos.y + 0.9), title, '+' + fmt(pts), color, true);
    spawnRing(pos, 1.35, color);
    Lighting.flash?.(pos, parseInt(color.slice(1), 16), 2.8, 0.28);
    Crowd.hype(0.14);
  }

  function step() {
    if (!RUN || RUN.gimmick || isSafety() || Tutorial.active || Circuit.stunt || Dispatch.active) return;
    if (G.state !== 'rolling' && G.state !== 'ragdoll') return;
    const id = activeCourse.id;
    const body = G.riderAttached ? cartBody : RB.pelvis;
    const p = body.translation();

    // Contact must register the splash and landing before a geyser can lift the rider.
    if (id === 'mall' && !G.riderAttached && RUN.hits[MALL_SURF.fountain.name]) {
      const pos = V3(p.x, p.y, p.z);
      for (const k of ORDER) RB[k].applyImpulse({ x: 0, y: 7.2 * RB[k].mass(), z: 2 * RB[k].mass() }, true);
      if (!settings.motion) spawnDust(pos, 18, 6, 0x99ecff);
      if (AU.ctx) AU.tone('sine', 240, 720, 0.16, 0.35);
      trigger(pos, 'FOUNTAIN GEYSER', 'burst the atrium valve', 1500, '#8eeefa');
    } else if (id === 'airport' && p.z > 19.6 && p.z < 21.5 && p.y < 2.2 && Math.abs(p.x) < 9.5) {
      const pos = V3(p.x, p.y, p.z);
      if (!settings.motion && settings.fractureView !== 'off' && G.xrayT <= 0) {
        $('scan-detail').textContent = '';
        G.xrayT = 1.15;
      }
      if (AU.ctx) { AU.tone('square', 1320, 1320, 0.09, 0.08); AU.tone('square', 1760, 1760, 0.09, 0.1, 0.1); }
      trigger(pos, 'TSA CLEARANCE', 'live security X-ray scan', 1800, '#7df2db');
    } else if (id === 'royal' && Math.hypot(p.x, p.z - 12.0) < 2.5 && p.y < 1.8) {
      const pos = V3(p.x, p.y, p.z);
      if (G.riderAttached) cartBody.applyImpulse({ x: 0, y: 6.8 * cartBody.mass(), z: 1.5 * cartBody.mass() }, true);
      else for (const k of ORDER) RB[k].applyImpulse({ x: 0, y: 6.5 * RB[k].mass(), z: 1.5 * RB[k].mass() }, true);
      if (!settings.motion) spawnDust(pos, 16, 5, 0xffd23f);
      if (AU.ctx) { AU.tone('triangle', 880, 1320, 0.14, 0.18); AU.tone('triangle', 1046, 1568, 0.14, 0.25, 0.09); }
      trigger(pos, 'JACKPOT!', 'hit the casino floor trigger', 2000, '#ffd23f');
    } else if (id === 'funeral' && p.z > 13.5 && p.z < 18.5 && Math.abs(p.x) < 4.5 && p.y < 2.5) {
      const pos = V3(p.x, p.y, p.z);
      for (const { b } of propBodies) {
        if (!b.isDynamic() || !b.isEnabled()) continue;
        const t = b.translation(), dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.2 && d < 7) b.applyImpulse({ x: (dx / d) * 6 * b.mass(), y: 3.5 * b.mass(), z: (dz / d) * 6 * b.mass() }, true);
      }
      if (AU.ctx) for (const f of [130.81, 164.81, 196.0, 261.63]) AU.tone('sawtooth', f, f * 0.99, 0.09, 0.75);
      trigger(pos, 'FINAL CHORD', 'organ blast scattered the pews', 1800, '#dfa9ff');
    }
  }

  return { step };
})();
