// Skyline's airport graphics. Two road surfaces, one shared sheet for all the
// vertical signage, glass walkway, shuttle, kicker and sloped markings.
// No extra lights or work on the animation loop.
function parkadeGraphics() {
  const ink = '#10233b', white = '#fff6dc', gold = '#ffbc21', green = '#17ce91', cyan = '#42dffc';
  const rect = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const poly = (g, col, points) => {
    g.beginPath(); for (const [x, y] of points) g.lineTo(x, y);
    g.closePath(); g.fillStyle = col; g.fill();
  };
  const label = (g, text, x, y, size, width, col) => {
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 ' + size + 'px sans-serif'; g.fillText(text, x, y, width);
  };
  const plane = (g, x, y, scale, col) => {
    g.save(); g.translate(x, y); g.scale(scale, scale); g.rotate(.72);
    g.fillStyle = col;
    g.fill(new Path2D('M-6 -23 Q-6 -55 0 -55 Q6 -55 6 -23 L6 -16 L45 8 L45 16 L6 3 L4 36 L18 45 L18 51 L0 46 L-18 51 L-18 45 L-4 36 L-6 3 L-45 16 L-45 8 L-6 -16Z'));
    g.restore();
  };
  // Local seed: changing the amount of weathering never changes a daily layout.
  let seed = 503;
  const rand01 = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const surface = (name, paint) => {
    const map = makeTex(1024, 1024, g => {
      g.canvas.dataset.parkade = name;
      g.save(); paint(g); g.restore();
      for (const c of ['#16223233', '#ffe9c926']) {
        g.fillStyle = c;
        for (let i = 0; i < 11600; i++) g.fillRect(rand01() * 1024, rand01() * 1024, .5 + rand01() * 2.4, 1.4);
      }
      // Outside the playable lot the map clamps to its border. Keep that
      // gutter clear so flecks in the paint cannot stretch to the horizon.
      if (name === 'lot') {
        g.strokeStyle = '#474950'; g.lineWidth = 22; g.strokeRect(0,0,1024,1024);
      }
    });
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    return std(0xffffff, .91, 0, { map });
  };
  const deck = surface('deck', g => {
    // Paint in chase-camera orientation. The camera looks along positive z.
    g.translate(1024, 1024); g.rotate(Math.PI);
    rect(g, 0, 0, 1024, 1024, '#686d73');
    for (let y = 112; y < 1024; y += 181) {
      rect(g, 0, y, 1024, 2, '#19253491'); rect(g, 0, y + 2, 1024, 1, '#adb1a8');
    }
    for (const side of [-1, 1]) {
      g.save(); g.translate(512, 0); g.scale(side, 1);
      for (let y = 476; y < 1024; y += 134) rect(g, 328, y, 163, 6, '#e2e1cf');
      rect(g, 460, 0, 48, 1024, '#17202e5c');
      for (let y = 0; y < 1024; y += 36) rect(g, 461, y, 26, 14, gold);
      g.restore();
    }
    for (const [x, title, tint, base] of [[205,'LEVEL 4',cyan,'#17446c'], [512,'EXPRESS',gold,ink], [819,'EXIT',green,'#035343']]) {
      g.save(); g.translate(x, 0);
      // Colour key at the split, narrow running lines continue back to the start.
      rect(g, -124, 0, 248, 350, base);
      rect(g, -124, 346, 248, 6, tint);
      for (const sign of [-1,1]) {
        const edge = sign * 122;
        rect(g, edge - 3, 0, 6, 927, tint);
        rect(g, edge + sign * 14 - 1, 0, 2, 927, white);
        for (let i = 0; i < 4; i++) rect(g, edge - 14 * sign, 370 + i * 15, 11 * sign, 8, tint);
      }
      poly(g, tint, [[-42,209],[0,148],[42,209],[15,209],[15,245],[-15,245],[-15,209]]);
      label(g, title, 0, 292, 66, x === 512 ? 222 : 176, white);
      g.restore();
    }
    // Broad curved pairs of tire marks fan out from the start.
    for (let i = 0; i < 18; i++) {
      const end = 512 + (i % 3 - 1) * 316 + rand01() * 67 - 33, start = 500 + rand01() * 74;
      g.strokeStyle = '#10142615'; g.lineWidth = 4 + rand01() * 8;
      const y = 675 + rand01() * 138;
      for (const s of [-44,44]) {
        g.beginPath(); g.moveTo(start + s, y);
        g.bezierCurveTo(start + s, 615, end + s, 445, end + s, -10); g.stroke();
      }
    }
    rect(g, 395, 782, 234, 8, white); label(g, 'P5', 512, 864, 112, 182, '#e2ded3');
  });
  const stalls = [
    [-1.4, 7.4, .04, 0xd3313a], [1.35, 8.3, -.05, 0x2370c4],
    [-2.4, 18, Math.PI / 2, 0xede5d5], [2.3, 17.6, Math.PI / 2 + .06, 0x279174],
    [5.2, 19.8, .1, 0xed9816], [7.9, 20.2, -.04, 0x924ac9],
    [-14.8, 8, Math.PI / 2, 0x1f2329], [-14.8, 13.4, Math.PI / 2, 0xacb8c9], [14.8, 10.7, -Math.PI / 2, 0x2370c4]
  ];
  const lot = surface('lot', g => {
    // x = -22..22, z = -6..42. The outermost texel is clamped beyond the wall.
    g.scale(1024 / 44, 1024 / 48); g.translate(22, 6);
    rect(g, -22, -6, 44, 48, '#474950');
    for (let x = -21; x < 22; x += 6) rect(g, x, -5.8, .055, 47.6, '#20283788');
    for (let z = -5; z < 42; z += 6) rect(g, -21.8, z, 43.6, .055, '#20283788');
    for (const x of [-17.3, 12.3]) {
      for (let z = 3.95; z < 22; z += 2.7) rect(g, x, z, 5, .13, '#dedbcb');
      rect(g, x, 3.95, .13, 16.3, '#dedbcb');
    }
    for (let x = -10; x < 10; x += 2.6) rect(g, x, 35.9, .13, 4.7, '#dedbcb');
    // Mark both straights and the curves of the taxi's actual circuit.
    for (const r of [3.2,6.6]) {
      g.beginPath(); g.arc(15, 28.5, r, -Math.PI / 2, Math.PI / 2);
      g.arc(-15, 28.5, r, Math.PI / 2, 1.5 * Math.PI); g.closePath();
      g.strokeStyle = '#e2a732'; g.lineWidth = .14; g.stroke();
    }
    for (const s of [-1,1]) {
      g.save(); g.translate(0, 28.5); g.scale(s,s);
      for (let x = -14; x < 14; x += 5.5) {
        rect(g, x, -5.06, 1.65, .32, white);
        poly(g, white, [[x+1.6,-5.45],[x+2.6,-4.9],[x+1.6,-4.35]]);
      }
      g.restore();
    }
    for (const x of [-2.2,2.1]) rect(g,x,.5,.1,12,gold);
    for (const x of [-8, 8]) for (let z = 22.25; z < 35; z += 1.05) rect(g, x - 1.2, z, 2.4, .52, '#dddacf');
    rect(g, -5.6, 26.45, 11.2, 3.7, '#175486');
    // Broad contacts keep the parked vehicles grounded with shadows off.
    for (const [x, z, yaw] of [...stalls, [0,28.2,Math.PI / 2]]) {
      g.save(); g.translate(x, z); g.rotate(-yaw);
      if (!x) g.scale(1.35, 2.28);
      for (let r = 0; r < .62; r += .12) rect(g, -.82-r, -2-r, 1.64+r*2, 4+r*2, '#0a10223d');
      g.restore();
    }
  });

  const slices = {
    shuttle: [0,0,1024,288], mast: [0,288,768,152], p4: [768,288,128,152], p5: [896,288,128,152],
    kicker: [0,440,512,256], exit: [512,440,512,92], slow: [512,532,512,82], pillars: [512,614,512,82],
    concourse: [0,696,1024,240], parking: [0,936,512,88], ticket: [512,936,512,88]
  };
  const map = makeTex(1024,1024,g => {
    g.canvas.dataset.parkade = 'signs';
    function panel(key, c, fn) {
      const [x,y,w,h] = slices[key];
      g.save(); g.translate(x,y); g.beginPath(); g.rect(0,0,w,h); g.clip();
      rect(g,0,0,w,h,c); fn(w,h); g.restore();
    }
    panel('shuttle', white, () => {
      rect(g,0,0,1024,126,ink);
      const glass = g.createLinearGradient(0,0,0,126);
      glass.addColorStop(0,'#458092'); glass.addColorStop(1,'#122137');
      for (let x = 18; x < 1000; x += 125) {
        rect(g,x,12,114,104,glass); rect(g,x+5,16,104,4,'#ffeabc');
        for (const dx of [20,64]) rect(g,x+dx,84,28,32,'#19253b');
        poly(g,'#ffffff1b',[[x+3,116],[x+58,12],[x+83,12],[x+28,116]]);
      }
      rect(g,0,214,1024,80,'#15539a'); rect(g,0,223,1024,14,cyan);
      plane(g,254,170,.72,ink); label(g,'AIRPORT SHUTTLE',547,176,55,496,ink);
      for (const x of [16,842]) {
        rect(g,x,6,160,275,ink);
        for (let i=0;i<2;i++) {
          rect(g,x+7+76*i,18,68,235,glass);
          rect(g,x+7+76*i,133,68,9,gold);
        }
      }
      rect(g,344,245,336,28,ink); label(g,'05    •    TERMINAL',512,260,25,280,gold);
    });
    panel('mast',ink,() => {
      for (let i=0; i<3; i++) rect(g,0,118+i*9,768,8,[cyan,white,gold][i]);
      plane(g,80,69,.98,gold); label(g,'SKYLINE',398,69,105,440,white);
      rect(g,640,0,128,118,'#195dba'); label(g,'P',704,70,96,102,white);
    });
    for (const [i,col] of [[4,cyan],[5,gold]]) panel('p'+i,ink,() => {
      rect(g,0,106,128,46,col); label(g,'P'+i,64,62,83,106,white);
      label(g,i===4?'DOWN':'ROOF',64,129,26,94,ink);
    });
    panel('kicker',ink,() => {
      for (let i=0; i<3; i++) {
        const y = i * 84;
        poly(g,gold,[[0,y+50],[256,y],[512,y+50],[512,y+98],[256,y+48],[0,y+98]]);
      }
      for (const x of [10,478]) {
        rect(g,x,0,24,256,ink);
        for (let y=12; y<256; y+=32) rect(g,x+6,y,12,19,white);
      }
    });
    panel('exit','#09674d',() => {
      rect(g,12,10,166,72,white); label(g,'EXIT',95,52,59,138,'#09674d');
      label(g,'PAY ON FOOT',342,50,44,286,white);
    });
    panel('slow','#0b6d58',() => label(g,'SLOW',256,46,76,390,white));
    panel('pillars','#193c69',() => label(g,'MIND THE PILLARS',256,47,64,472,white));
    panel('concourse',ink,() => {
      const glass = g.createLinearGradient(0,0,0,240);
      glass.addColorStop(0,'#69d2d9'); glass.addColorStop(.64,'#31547a'); glass.addColorStop(1,ink);
      for (let x=0; x<1024; x+=128) {
        rect(g,x+4,6,120,218,glass); rect(g,x+7,40,114,9,'#fff3b0');
        rect(g,x+4,68,120,5,ink);
        for (let i=0; i<3; i++) {
          const h = 8+rand01()*53;
          rect(g,x+8+36*i,222-h,33,h,'#183458');
        }
        poly(g,'#e4fffe27',[[x+5,196],[x+82,6],[x+120,6],[x+32,224],[x+5,224]]);
      }
      rect(g,0,222,1024,12,cyan);
    });
    panel('parking','#164896',() => label(g,'P5    /    SKYLINE',256,49,60,453,white));
    panel('ticket',ink,() => label(g,'24 H    •    PAY HERE',256,49,56,462,gold));
  });
  const signs = Lighting.register(std(0xffffff,.66,0,{...INK_DEPTH, map, emissive:0xffffff,emissiveMap:map}));
  const trimUV = (geo,key) => {
    const uv = geo.attributes.uv, [u,v,w,h] = slices[key];
    for (let i=0; i<uv.count; i++) uv.setXY(i,(u+3+(w-6)*uv.getX(i))/1024,1-(v+3+(h-6)*(1-uv.getY(i)))/1024);
    return geo;
  };
  function sign(key,x,y,z,w,h,yaw=Math.PI) {
    const geo = xf(new THREE.PlaneGeometry(w,h),x,y,z,0,yaw);
    addStatic(trimUV(geo,key),signs,{cast:false});
  }
  function slope(key,x,z,w,h) {
    const geo = xf(new THREE.PlaneGeometry(w,h), x,garageRampY(z)+.014,z,-Math.PI/2+GAR_SLOPE,0,Math.PI);
    addStatic(trimUV(geo,key),signs,{cast:false});
  }
  return { deck, lot, stalls, signs, trimUV, sign, slope };
}

// The taxi and parked sedans use the same body and cabin, matching the original
// box and windshield hull. Group trim by finish so the taxi has five draws.
function parkadeSedans(tire, chrome, lamp) {
  // Wide highlights keep the low sun from flashing off each passing roof.
  const lacquer = std(0xffffff,.48,.22,{vertexColors:true});
  const glazing = std(0x315370,.29,.25,{envMapIntensity:1.55});
  const radiator = std(0x131921,.64);
  function model(color, taxi = false) {
    const groups = new Map();
    const put = (mat, geo, shade = color) => {
      if (mat === lacquer) {
        const c = new THREE.Color(shade), n = geo.attributes.position.count;
        const col = new THREE.Float32BufferAttribute(new Float32Array(n*3), 3);
        for (let i=0; i<n; i++) col.setXYZ(i,c.r,c.g,c.b);
        geo.setAttribute('color',col);
      }
      if (!groups.has(mat)) groups.set(mat,[]);
      groups.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
    };
    const box = (mat,x,y,z,w,h,d,shade,rx=0) => put(mat, xf(new THREE.BoxGeometry(w,h,d),x,y,z,rx), shade);
    put(lacquer, xf(new RoundedBoxGeometry(1.82,.62,4.25,2,.14),0,.62,0));
    const cab = new THREE.Shape();
    cab.moveTo(-1.3,0); cab.lineTo(1.05,0); cab.lineTo(.42,.5); cab.lineTo(-.95,.5); cab.closePath();
    put(glazing, xf(new THREE.ExtrudeGeometry(cab,{depth:1.62,bevelEnabled:false}),.81,.92,0,0,-Math.PI/2));
    box(lacquer,0,1.443,-.27,1.64,.052,1.4);
    const black = taxi ? tire : radiator;
    box(black,0,.34,0,1.75,.18,3.8);
    for (const s of [-1,1]) {
      const x = .814*s;
      box(black,x,1.17,-.22,.032,.49,.072);
      box(lacquer,x,1.17,-1.12,.035,.627,.085,color,.61);
      box(lacquer,x,1.17,.73,.035,.825,.063,color,-.9);
      box(lacquer,.957*s,1.01,.83,.24,.102,.164);
      box(chrome,.914*s,.843,-.49,.022,.037,.19);
      box(chrome,.914*s,.843,.27,.022,.037,.19);
      box(black,.909*s,.63,-.22,.012,.55,.02);
      box(black,.91*s,.403,0,.014,.058,1.86);
      for (const z of [-1.3,1.32]) {
        for (const [mat,r,w,cx] of [[tire,.33,.26,.805],[chrome,.207,.02,.94],[black,.09,.022,.955]])
          put(mat, xf(new THREE.CylinderGeometry(r,r,w,16),s*cx,.33,z,0,0,Math.PI/2));
      }
      box(chrome,0,.43,s*2.12,1.86,.096,.1);
      box(black,0,.675,s*2.123,.83,.195,.037);
      box(lacquer,0,.673,s*2.148,.376,.136,.02,0xffefcd);
      if (taxi) {
        if (s > 0) box(lamp,0,1.58,-.2,.86,.215,.32);
        for (let i=0; i<28; i++) box(lacquer,s*.918,.65+(i%2)*.117,(i-13.5)*.126,.02,.117,.126,0x171821);
        for (const dx of [-.62,.62]) box(s===1 ? lamp : lacquer,dx,.74,s*2.138,.34,.14,.04,0xec291d);
      }
    }
    return Array.from(groups, ([mat,geos])=>[mat,mergeGeometries(geos)]);
  }
  return model;
}

// Elevated airport concourse. Its full footprint stays behind the lot wall.
function parkadeSkywalk(box, art, {conc,blue,hazard,sodium}) {
  const z = 45, noCast = { cast:false };
  for (const s of [-1,1]) {
    const x = s*21;
    box(x,5.74,z,6,11.48,6,conc,{uv:.18,cast:false});
    box(x,11.56,z,6.52,.24,6.52,hazard,noCast);
    box(x,5.75,z-3.08,3.9,11.4,.17,blue,noCast);
    art.sign('p5',x,6.1,z-3.19,3.33,4.7);
    for (const a of [-1,1]) box(x+a*2.11,5.8,z-3.1,.13,10.95,.15,sodium,noCast);
    for (const p of [6,14]) {
      box(s*p,2.84,z,.71,5.68,2.6,conc,{uv:.3,cast:false});
      box(s*p,5.23,z,3,.92,2.8,hazard,noCast);
    }
  }
  box(0,7.25,z,36,3.56,3.6,hazard,noCast);
  for (let x=-12;x<=12;x+=12) {
    art.sign('concourse',x,7.36,z-1.83,12,2.93);
    for (const s of [-1,1]) {
      const beam = new THREE.BoxGeometry(.14,4.3,.15);
      addStatic(xf(beam,x+1.5*s,7.28,z-1.96,0,0,.73*s),MAT.steel,noCast);
    }
  }
  box(0,5.55,z,36,.33,3.88,blue,noCast);
  box(0,8.96,z,36,.23,4.02,blue,noCast);
  box(0,8.86,z-2.02,35.8,.098,.07,sodium,noCast);
  box(0,7.45,z-2.11,14.2,2.78,.29,hazard,noCast);
  art.sign('mast',0,7.45,z-2.28,13.96,2.64);
}
