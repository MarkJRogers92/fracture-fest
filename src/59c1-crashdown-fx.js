// Flat ink on the ground, a small suspended arrow, and one pool of 3D streaks.
// All effects are functions of the recorded time, including backwards seeks.
const CrashdownFX = (() => {
  const ink = '#17182b', orange = '#ff5123', gold = '#ffcc32', cream = '#fff8dc';
  const tau = 2*Math.PI;
  function paint(g) {
    g.translate(256,256);
    g.lineJoin = 'round';
    return {
      polygon(points, color, outline=0) {
        g.beginPath();
        for (let i=0;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
        g.closePath();
        if (outline) { g.lineWidth=outline; g.strokeStyle=ink; g.stroke(); }
        g.fillStyle=color; g.fill();
      },
      arc(r,w,color,a=0,b=tau) {
        g.beginPath(); g.arc(0,0,r,a,b); g.lineWidth=w; g.strokeStyle=color; g.stroke();
      },
    };
  }
  function decal(name, painter) {
    const map = makeTex(512,512,g=>painter(g,paint(g)));
    const material = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,
      side:THREE.DoubleSide, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2});
    material.forceSinglePass=true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material);
    mesh.visible=false; mesh.name=name; mesh.renderOrder=5;
    scene.add(mesh);
    return mesh;
  }
  const target = decal('Crashdown target',(g,{arc,polygon})=>{
    arc(160,62,ink); arc(160,45,orange); arc(174,12,cream);
    arc(120,12,gold); arc(68,88,'#22162eaa'); arc(38,74,ink);
    for(let i=0;i<4;i++){
      polygon([-38,-236,38,-236,0,-178],gold,14);
      arc(158,19,cream,.31,1.06); g.rotate(tau/4);
    }
    polygon([1,-73,51,-73,12,-12,47,-12,-33,76,-11,15,-51,15],gold,8);
  });
  // Show how far the wave can reach. The rim, unlike the bullseye, can
  // be obscured by a prop, so players can see what is inside it.
  const reach = decal('Crashdown radius', (g,{arc})=>{
    for(let i=0;i<16;i++){
      const half = i%4 ? .088 : .145;
      arc(243,10,ink,-half,half);
      arc(243,5,i%4 ? cream : gold,-half,half);
      if(i%4===0)arc(232,6,orange,-.11,.11);
      g.rotate(tau/16);
    }
  });
  // The marked surface may be behind the front face of a crate. Keep the
  // crosshair visible even through the prop being targeted.
  target.material.depthTest = false;
  target.renderOrder = 11;
  const arrow = new THREE.Sprite(new THREE.SpriteMaterial({
    map:makeTex(128,128,g=>{
      g.scale(.25,.25);
      const {polygon}=paint(g);
      for(const y of [-185,5]){
        polygon([-202,y-29,0,y+61,202,y-29,202,y+73,0,y+185,-202,y+73],y<0?cream:orange,36);
      }
    }), transparent:true, depthWrite:false, toneMapped:false,
  }));
  arrow.name='Crashdown arrow';arrow.visible=false; arrow.renderOrder=12;
  arrow.material.depthTest=false;
  scene.add(arrow);

  const wave = decal('Crashdown wave',(g,{arc,polygon})=>{
    const rng=seededRandom('crashdown-ink');
    for(let i=0;i<48;i++){
      const r=182+rng()*66, w=4+11*rng();
      polygon([-w,-142,3,-r,w,-151,0,-133],i%3?orange:gold,4);
      g.rotate(tau/48);
    }
    arc(159,39,ink); arc(159,30,orange); arc(168,12,cream);
    for(let i=0;i<9;i++){
      arc(138,11,gold,.02,.26+rng()*.35);
      arc(116,6,cream,.28,.42+rng()*.24);
      polygon([-13,-160,0,-(188+rng()*45),17,-157,0,-132],cream);
      g.rotate(tau/9);
    }
  });
  const COUNT=34, axis=V3(0,1,0), dir=V3(), pose=new THREE.Object3D();
  const rays = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}), COUNT);
  rays.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rays.name='Crashdown streaks'; rays.visible=false; rays.frustumCulled=false; rays.renderOrder=6;
  for(let i=0;i<COUNT;i++) rays.setColorAt(i,new THREE.Color([orange,cream,gold,gold][i%4]));
  scene.add(rays);
  function streaks(p,t,diving) {
    rays.visible=true;
    rays.count=diving?14:COUNT;
    for(let i=0;i<rays.count;i++){
      const a=i*2.39996, k=(i*17%31)/31;
      const r=diving ? .42+k*.26 : .24+(2.3+2*k)*t;
      const x=Math.sin(a), z=Math.cos(a);
      const y=diving?(t*3+k)%1*1.6:.13+t*(.9+2.9*k)-2.6*t*t;
      pose.position.set(p.x+x*r,p.y+y,p.z+z*r);
      const w=(.022+.05*k)*(diving?1:1-t);
      pose.scale.set(w,diving ? .32+.56*k : (.22+.8*k)*(1-t),w);
      dir.set(diving?0:x,diving?1:.38+k-.92*t,diving?0:z).normalize();
      pose.quaternion.setFromUnitVectors(axis,dir);
      pose.updateMatrix(); rays.setMatrixAt(i,pose.matrix);
    }
    rays.material.opacity=diving ? .86 : (1-t)*(G.xrayOn ? .28 : 1);
    rays.instanceMatrix.needsUpdate=true;
  }
  function place(mesh,spot,size){
    mesh.visible=true;
    mesh.position.copy(spot.point).addScaledVector(spot.normal,.08);
    mesh.quaternion.setFromUnitVectors(axis,spot.normal);
    mesh.scale.setScalar(size);
  }
  function clear(){target.visible=reach.visible=arrow.visible=wave.visible=rays.visible=false}
  function draw(time,drop,preview,rider) {
    clear();
    const elapsed=drop ? time-drop.start : -1;
    const diving=isDiving(drop,time);
    const spot=diving?drop.target:preview;
    if (spot && settings.landingGuide && !G.xrayOn) {
      const pulse=settings.motion ? 0 : Math.sin(time*10);
      place(target,spot,diving?2.35:1.94+.08*pulse);
      target.material.opacity=diving ? clamp((rider.y-spot.point.y-.45)/2,0,1) : .91;
      if(spot.normal.y>.7 && rider.y-spot.point.y>1.55){
        place(reach,spot,2*WAVE_RADIUS*256/243);
        reach.material.opacity = diving ? .78*target.material.opacity : .56;
      }
      if(!diving && rider.y-spot.point.y>1.55){
        arrow.visible=true;
        arrow.position.copy(spot.point);
        arrow.position.y+=.64+.06*pulse;
        arrow.scale.setScalar(.69);
      }
    }
    if(!drop || settings.motion || elapsed<0)return;
    if(diving){streaks(rider,elapsed,true);return}
    if(drop.hit==null)return;
    const age=grade.uniforms.uTime.value-drop.hitClock;
    if(age<0 || age>.49)return;
    const t=age/.49, spread=1-(1-t)**3;
    place(wave,drop,1.1+7*spread);
    wave.material.opacity=(1-t*t)*(G.xrayOn ? .29 : .95);
    streaks(drop.point,t,false);
  }
  return {draw,clear};
})();
