// Drainpipe's painted concrete, sunset graphics and light boxes. Built once with
// the park. No extra camera, lighting passes, full-screen effects or per-frame work.
function parkGraphics() {
  const ink = '#16234a', foam = '#fff3c9', aqua = '#30e7d2', punch = '#ff5163', gold = '#ffcf53';
  const solid = (g, color, ...box) => { g.fillStyle = color; g.fillRect(...box); };
  const panel = (name, w, h, draw, fill = 0.38) => {
    const map = makeTex(w, h, (g, w, h) => {
      g.canvas.dataset.park = name;
      draw(g, w, h);
    });
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    return std(0xffffff, .84, 0, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: fill });
  };
  function checker(g, x, y, cols, rows, size) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      solid(g, (r + c) % 2 ? ink : foam, x + c * size, y + r * size, size, size);
  }
  function type(g, title, x, y, px, room, color) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '400 ' + px + 'px Bungee, Impact, sans-serif';
    const k = Math.min(1, room / g.measureText(title).width);
    g.save(); g.translate(x, y); g.scale(k, 1);
    g.fillStyle = color; g.fillText(title, 0, 0); g.restore();
    g.canvas.dataset.label = title;
    g.canvas.dataset.fit = String(k * g.measureText(title).width / g.canvas.width);
  }
  function waves(g, w, h) {
    g.save(); g.scale(w, h);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = [ink, aqua, '#227da5', '#26376b'][i];
      const d = i * .077;
      g.beginPath(); g.moveTo(0, .33 + d);
      g.bezierCurveTo(.17, 1.05 + d, .29, .03 + d, .48, .46 + d);
      g.bezierCurveTo(.64, .89 + d, .85, .12 + d, 1, .43 + d);
      g.lineTo(1, 1); g.lineTo(0, 1); g.fill();
    }
    g.restore();
  }
  function sunset(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#732fa3'); sky.addColorStop(.46, punch); sky.addColorStop(.8, gold);
    solid(g, sky, 0, 0, w, h);
    g.save(); g.beginPath(); g.arc(w * .22, h * .48, h * .42, 0, Math.PI * 2); g.clip();
    solid(g, gold, 0, 0, w, h * .32);
    for (let i = 0; i < 6; i++) solid(g, gold, 0, h * (.34 + .08 * i), w, h * (.065 - i * .007));
    g.restore();
    // Silhouettes of two palms leaning into the wind.
    for (const [x, s] of [[.085, .69], [.77, .78], [.885, .47]]) {
      g.save(); g.translate(w * x, h * (1 - s)); g.scale(h * s, h * s);
      g.fillStyle = ink;
      g.fill(new Path2D('M-.13 1 Q-.04 .4 0 0 Q.01 .44 -.05 1Z'));
      for (let i = 0; i < 8; i++) {
        g.save(); g.rotate(i * .68 - 3);
        g.fill(new Path2D('M0 0 Q.38 -.27 .55 .13 L.38 .04 .40 .09 .24 .03 .25 .08Z'));
        g.restore();
      }
      g.restore();
    }
    waves(g, w, h);
  }
  function sideMural(g, w, h) {
    sunset(g, w, h);
    g.save(); g.translate(.51 * w, .5 * h); g.transform(1, -.045, -.18, 1, 0, 0);
    const word = 'SEND IT!';
    for (const [off, color] of [[.09, ink], [.048, punch], [0, foam]])
      type(g, word, 0, off * h, h * .63, w * .69, color);
    g.restore();
    checker(g, 0, h - 32, w / 16, 2, 16);
  }
  function ground(g, w, h) {
    // Reuse the concrete grain underneath the court paint.
    solid(g, '#8cabc1', 0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .52;
    g.fillStyle = g.createPattern(TX.concrete.image, 'repeat'); g.fillRect(0, 0, w, h);
    g.restore();
    for (let y = 0; y < h; y += 160) {
      solid(g, '#466281', 0, y, w, 2);
      solid(g, '#a3b2c3', 0, y + 2, w, 1);
      solid(g, '#647c96', (y % 320 ? .32 : .65) * w, y, 2, 160);
    }
    for (const side of [0, 1]) {
      g.save(); if (side) { g.translate(w, 0); g.scale(-1, 1); }
      solid(g, ink, 0, 0, .073 * w, h);
      solid(g, side ? aqua : punch, .013 * w, 0, .037 * w, h);
      solid(g, foam, .085 * w, 0, .009 * w, h);
      g.restore();
    }
  }
  const lane = (label, color) => panel('lane', 384, 112, (g, w, h) => {
    solid(g, ink, 0, 0, w, h);
    solid(g, color, 0, 0, w, 10);
    type(g, label, w / 2, h * .55, 78, w * .88, foam);
  }, .56);
  // The rider fills the center of this wall on the title camera. Keep it free of type.
  const bridge = panel('bridge', 1024, 208, (g, w, h) => {
    sunset(g, w, h);
    checker(g, 0, h - 16, w / 16, 1, 16);
  }, .25);
  const mural = panel('mural', 1280, 256, sideMural, .48);
  const channel = panel('channel', 1280, 224, (g, w, h) => {
    sunset(g, w, h); type(g, 'DRAINPIPE', .5 * w, .46 * h, h * .68, w * .52, ink);
    type(g, 'DRAINPIPE', .5 * w, .415 * h, h * .68, w * .52, foam);
  }, .63);
  const bank = panel('return', 384, 512, (g, w, h) => {
    ground(g, w, h);
    checker(g, 32, 165, 20, 2, 16);
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(w / 2, 214 + i * 75);
      g.fillStyle = [aqua, ink, punch][i];
      g.fill(new Path2D('M-105 44 L0 0 105 44 105 75 0 31 -105 75Z'));
      g.restore();
    }
  });
  const bowl = panel('bowl', 384, 1024, (g, w, h) => {
    ground(g, w, h);
    g.save(); g.translate(w * .54, h * .43); g.scale(1, .9);
    g.beginPath(); g.arc(0, 0, 125, 0, 2 * Math.PI); g.strokeStyle = ink; g.lineWidth = 13; g.stroke();
    g.clip(); g.translate(-125, -125); sunset(g, 250, 250); g.restore();
  }, .30);
  const drop = panel('slope', 256, 512, (g, w, h) => {
    ground(g, w, h);
    checker(g, 20, 453, 18, 2, 12);
    for (let y = 70; y < 414; y += 103) {
      g.save(); g.translate(w / 2, y);
      g.fillStyle = foam; g.fill(new Path2D('M-56 31 L0 0 56 31 56 45 0 14 -56 45Z')); g.restore();
    }
  });
  const trim = panel('drop-trim', 480, 64, g => checker(g, 0, 0, 15, 2, 32), .35);
  const wire = makeTex(64, 64, g => {
    g.lineWidth = 3; g.strokeStyle = '#c1ccd5';
    g.stroke(new Path2D('M0 0 L64 64 M0 64 L64 0'));
  });
  const fence = std(0xffffff, .84, 0, { map: wire, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true, emissive: 0x474960, opacity: .72 });
  return { bridge, mural, channel, bank, bowl, drop, lane, trim, fence };
}
