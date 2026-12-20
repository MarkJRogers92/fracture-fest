// Roadshow production locations. The ramp, jump cues, displacement scoring and
// prop replay use Roadshow's rules. Each moving set piece is a Rapier body.
const Locations=(()=>{
  const sets={
    superstore:['Black Friday Superstore','Doorbusters','Dodge the cart rush and hit the TV stack','TV box','mall_amb',0x27395f,0xffe800,0xee3445,4.15,.55,.52],
    court:['County Courthouse','Case dismissed','Skip down the marble stairs into the files','Case file','amb_plaza',0x3c2543,0xe8bc62,0x8e2738,5.2,3,.1],
    cruise:['Cruise Ship','All at sea','Ride the rolling deck into the buffet','Buffet trolley','amb_carwash',0x155398,0x4be6f4,0xf24c42,4.6,1.25,.38],
    wedding:['Wedding Reception','Crash the party','Aim for the wedding cake and champagne tower','Cake tier','mall_amb',0x593352,0xffdd92,0xe86687,3.6,.45,.4],
    studio:['Movie Studio','One more take','Burst through the breakaway saloon','Set panel','amb_garage',0x693f32,0xffca48,0xbe462d,4.35,.55,.59],
    site:['Construction Site','Overtime','Time the rising platform and scatter the barrels','Site barrel','amb_yard',0x374455,0xffaf16,0xf5631d,4.85,1.72,.32],
    village:['Retirement Community','Early bird','Beat the golf cart across the shuffleboard court','Shuffle puck','amb_skate',0x146457,0xc9f882,0xf18f60,3.9,.3,.38],
    funeral:['Funeral Home','Last respects','Send the empty casket down the aisle','Flower stand','amb_ramp',0x34254c,0xf0c166,0x9771c6,3.6,.32,.31],
    scrapyard:['Copperhead Scrapyard','Metal fatigue','Dodge the magnet and scatter the tires','Spare tire','amb_yard',0x383951,0xffc631,0xe45131,4.18,.53,.39],
    lodge:['Avalanche Ski Lodge','Last lift','Slip past the snowcat and launch the sleds','Sled','amb_skate',0xafd8ed,0x135198,0xec3944,4.92,.43,.32],
    museum:['Kepler Science Museum','Chain reaction','Beat the pendulum to the atom exhibit','Atom','mall_amb',0x18234e,0x44ffda,0xd845bd,3.8,.48,.53],
  };
  const signs={
    superstore:['BLACK FRIDAY','DOORS AT SIX   /   NO RETURNS'],
    court:['COUNTY COURT','JUSTICE   /   BY APPOINTMENT'],
    cruise:['BON VOYAGE','DECK 9   /   ALL YOU CAN EAT'],
    wedding:['JUST MARRIED','A BETTER HALF   /   A WORSE LANDING'],
    studio:['STAGE 07','PICTURE UP   /   QUIET ON SET'],
    site:['HARD HAT AREA','DAYS SINCE LAST INCIDENT    00'],
    village:['SUNSET PALMS','SHUFFLEBOARD FINALS   /   DINNER AT FOUR'],
    scrapyard:['COPPERHEAD','CASH FOR CLUNKERS   /   BY THE POUND'],
    lodge:['AVALANCHE','SKI PATROL   /   ON A BREAK'],
    museum:['KEPLER','PLEASE TOUCH   /   GENTLY'],
    funeral:['REST EASY','LATE ARRIVALS WELCOME']
  };
  const goals={
    superstore:['Price drop','Scatter three TVs in one run',3,'Aim between the moving carts. The front display can take the back row with it.'],
    court:['Motion granted','Dislodge two case files',2,'The first files sit at the foot of the stairs. The second stack guards the bench.'],
    cruise:['Room service','Scatter two buffet trolleys',2,'The deck rolls from side to side. Push a trolley across the planks to score.'],
    wedding:['Plus one','Knock two cake tiers loose',2,'Aim straight into the lower tiers to topple the whole cake. The champagne tower is behind it.'],
    studio:['Cut and print','Knock down two set panels',2,'The saloon walls are freestanding. Send one into the next row for a second take.'],
    site:['Double time','Move three site barrels',3,'Skim the lift to bounce over the first row. A low jump sends barrels flying.'],
    village:['Clean sweep','Slide three shuffle pucks',3,'Cut across the painted triangle for a chain reaction. The golf cart crosses the near end.'],
    scrapyard:['Retired','Send three tires flying',3,'Wait for the crane to pass, then clip the bottom tire in the tall center stack.'],
    lodge:['Sled service','Dislodge three sleds',3,'The red snowcat crosses the run. Aim low to send a sled skidding into the next row.'],
    museum:['Particle accelerator','Scatter three atoms',3,'Launch as the pendulum swings away. The blue rings shatter when the atoms collide.'],
    funeral:['In lieu of flowers','Topple two flower stands',2,'The casket slides easily. Send it into the flowers or roll into a wreath yourself.']
  };
  const hex=c=>'#'+c.toString(16).padStart(6,'0');
  const sides=[-1,1], dark=0x18223a, cream=0xffefd5, iron=0x617c91, gold=0xd49b45, walnut=0x703b32;
  function floor(id,g,w,h,ground,accent,trim){
    const court=id==='court', timber=id==='cruise'||id==='studio'||id==='wedding';
    g.fillStyle=hex(court?0xd9c1aa:timber?0xad7047:id==='site'?0x53545c:ground);g.fillRect(0,0,w,h);
    const dx=timber?12:32,dy=timber?128:32;
    for(let i=0;i<w;i+=dx)for(let j=-dy;j<h;j+=dy){
      g.fillStyle=((i/dx+j/dy)&1)?'#ffffee12':'#1f182716';
      g.fillRect(i,j+(timber?(i%5)*12:0),dx-1,dy-1);
    }
    const rect=(x,z,ww,dd,c)=>{g.fillStyle=c;g.fillRect((x/28+.5)*w,(z+32)/60*h,ww*w/28,dd*h/60)};
    if(id==='wedding'){
      for(let i=0;i<12;i++)for(let j=0;j<16;j++)rect(i-6,j*1.25,1,1.25,[(i+j)%2?'#f9e7bb':'#352744','#ffbb72','#c65277','#854768'][(i===0||i===11||j===0||j===15)?1+(i+j)%3:0]);
    }
    if(id==='village'){
      rect(-5,0,10,21,'#26888a');
      for(const s of sides)rect(s*4.85,0,.12,21,'#fffae9');
      g.strokeStyle='#f9f6d9';g.lineWidth=3;
      const line=(x,z,u,v)=>{g.beginPath();g.moveTo((.5+x/28)*w,(z+32)/60*h);g.lineTo((.5+u/28)*w,(v+32)/60*h);g.stroke()};
      for(const s of sides) line(0,5,s*4.35,18);
      for(const z of [10,14,18])line(-(z-5)*.335,z,(z-5)*.335,z);
      line(0,10,0,18);
      g.fillStyle='#fff8d0';g.textAlign='center';g.font='25px Bungee';
      for(const [x,z,n] of [[0,8.6,10],[1,12,8],[-1,12,8],[1.7,16,7],[-1.7,16,7]]){
        g.save();g.translate((.5+x/28)*w,(z+32)/60*h);g.rotate(Math.PI);g.fillText(n,0,8);g.restore();
      }
    }
    if(id==='funeral'||court||id==='superstore'){
      rect(-2.8,-30,5.6,56,hex(id==='funeral'?0x652e54:trim));
      for(const s of sides)for(const n of [2.52,2.31])rect(s*n,-30,.075,56,hex(accent));
    }
    if(id==='site'){
      for(let i=0;i<50;i++)for(const x of [-5.1,4])rect(x,-25+i,1.1,1,i%2?'#ec991d':'#171d2b');
      for(let i=0;i<9;i++)rect(-.08,i*2,.16,1,'#f9f2de');
    }
    if(id==='scrapyard'||id==='lodge'){
      for(const s of sides){
        rect(s*4.3,-28,.15,53,hex(accent));
        for(let i=0;i<50;i++)rect(3.96*s,i-25,.48,.5,i%2?hex(trim):'#faf6dd');
        for(const x of [1.24,1.51])rect(x*s,-26,.085,50,'#10204240');
      }
    }
    if(id==='museum'){
      for(let i=1;i<=5;i++){
        g.strokeStyle=hex(i%2?trim:accent);g.lineWidth=2;
        g.beginPath();g.ellipse(w/2,h*44/60,w*i/14,h*i/30,0,0,2*Math.PI);g.stroke();
      }
    }
    speckle(g,w,h,15000,['#fffccf21','#13081823'],1,3);
  }
  // Merge colored subparts before handing a movable item to the recorder.
  // A 36-part cart therefore costs one draw and one transform per frame.
  function buildSet(id,{box:B,cyl:C,ring:R,facade,put,tint,paint,accent:A,trim:T,ground:G}){
    const indoor=['superstore','court','funeral','wedding','museum'].includes(id);
    const wall={name:'Boundary',hard:.94}, oak={name:'Wood panel',hard:.79};
    const solid=(x,y,z,w,h,d,c,s=wall)=>{B(x,y,z,w,h,d,c);staticBox(x,y,z,w/2,h/2,d/2,s)};
    const pole=(x,y,z,r,h,c,s=wall)=>{C(x,y,z,r,h,c);staticCyl(x,y,z,h/2,r,s)};
    const bulb=(x,y,z,r,c,lit=false)=>put(new THREE.IcosahedronGeometry(r,0).translate(x,y,z),c,lit);
    const beam=(x,y,z,u,v,l,r,c)=>{
      const a=V3(x,y,z), b=V3(u,v,l), dir=b.clone().sub(a);
      put(new THREE.CylinderGeometry(r,r,dir.length(),6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),dir.normalize())).translate((x+u)/2,(y+v)/2,(z+l)/2),c);
    };
    function body(x,y,z,name,mass,collider,art,opts={}){
      const list=[];
      const add=(shape,c)=>list.push(tint(shape.index?shape.toNonIndexed():shape,c));
      art((x,y,z,w,h,d,c)=>add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c),
          (x,y,z,r,h,c,t=r,rx=0)=>add(new THREE.CylinderGeometry(t,r,h,16).rotateX(rx).translate(x,y,z),c),add);
      const mesh=propMesh(o=>o.add(new THREE.Mesh(mergeGeometries(list),paint)));
      mesh.userData.locationProp=name;
      addProp(mesh,V3(x,y,z),0,[{d:collider,m:mass,friction:opts.friction??.58,rest:opts.rest??.12,
        frictionMin:!!opts.slick,restMax:!!opts.bouncy}],{name,hard:opts.hard??.59},opts.drive?name:null);
      Object.assign(PROPS.at(-1),{prize:!!opts.prize,drive:opts.drive});
    }
    // A detachable layer leaves the underlying prize body (and score)
    // unchanged. Geometry is shared across the whole stack.
    const pieces=new Map();
    function lid(kind,threshold,w,h,d,color,shape){
      if(!pieces.has(kind)) pieces.set(kind,tint(shape(),color));
      const pr=PROPS.at(-1), cover=new THREE.Mesh(pieces.get(kind),paint);
      cover.name=kind+'-cover';
      pr.mesh.add(cover);
      pr.spill={kind,mesh:cover,threshold,w,h,d,color};
    }
    const cube=(w,h,d)=>()=>RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2);
    const round=(radius,h)=>()=>RAPIER.ColliderDesc.cylinder(h/2,radius);
    const target=sets[id][3];
    const tag=(x,y,z,w,h,text,sub='')=>facade(x,y,z,w,h,text,sub,hex(G),hex(A));
    const flower=(x,y,z,r,c)=>{
      for(let k=0;k<5;k++)bulb(x+Math.sin(k*1.257)*r,y+Math.cos(k*1.257)*r,z,.65*r,c);
      bulb(x,y,z-.04,.65*r,gold);
    };
    const palm=(x,z)=>{
      C(x,2.9,z,.31,5.8,0x885037,.2);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        put(new THREE.IcosahedronGeometry(1,0).scale(.56,.22,1.62).rotateX(.3-j%2*.6).rotateY(a).translate(x+Math.sin(a)*1.25,5.7+j%2*.38,z+Math.cos(a)*1.25),j%2?0x317459:0x739a45);
      }
    };
    function seats(x,z,w,c){
      B(x,.49,z,w,.2,.73,c);B(x,.8,z+.33,w,.94,.14,c);
      for(const s of sides){B(x+s*(w/2-.18),.38,z,.18,.76,.76,walnut);B(x+s*(w/2-.18),.78,z,.21,.09,.76,gold)}
      staticBox(x,.61,z,w/2,.61,.39,{name:'Bench',hard:.76});
    }
    function towerCloth(x,z){
      C(x,.48,z,1.14,.96,cream,1.07);C(x,.98,z,1.16,.08,gold);staticCyl(x,.5,z,.5,1.15,{name:'Banquet table',hard:.55});
      C(x,1.24,z,.14,.48,T);flower(x,1.68,z,.29,T);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;C(x+.86*Math.cos(a),1.05,z+.86*Math.sin(a),.19,.035,cream);}
    }
    // Low railings mark the edge on the open locations.
    for(const s of sides){
      solid(s*13.62,indoor?6.25:.52,-2,.5,indoor?12.5:1.04,60,indoor?G:iron);
      B(s*13.28,indoor?3.7:1.08,-2,.18,.14,60,A,true);
      for(let i=0;i<10;i++){
        const z=i*5.5-25;
        if(indoor){
          B(s*13,6,z,.58,12,.6,T);
          B(s*12.64,6,z,.18,5,.2,A,true);
          B(s*9,11.64,z,7,.14,.32,cream,true);
        }else B(s*13.29,.67,z,.16,1.34,.15,dark);
      }
    }
    if(indoor)B(0,12.8,-2,28,.36,60,dark);
    solid(0,indoor?6:.64,27.6,27.2,indoor?12:1.28,.74,indoor?G:iron);
    if(!indoor)for(const s of sides)B(s*7.4,3.7,27.04,.23,7.4,.23,dark);
    tag(0,6.8,27.1,16,4.3,...signs[id]);
    for(const s of sides)B(0,6.8+s*2.32,27.03,16.7,.17,.16,A,true);


    if(id==='scrapyard'){
      // The magnet travels along the gantry. Only its steel head can strike
      // the player. Start it at the exact phase the physics driver uses.
      const sweep=t=>4.55*Math.sin(1.88*t);
      for(const s of sides){
        pole(s*6.6,4,5,.39,8,A);
        for(let i=0;i<8;i++)C(s*6.6,.45+i,5,.4,.36,dark);
        for(let j=0;j<6;j++){
          const z=7.1*j-15;
          for(let i=0;i<2+j%3;i++){
            // Pancaked cars with inset glass, bumpers and exposed wheels.
            const x=s*10.43,y=i*1.42+.51,c=[T,iron,0x498685,A][(j+i)%4];
            solid(x,y,z,4.92,.91,2.56,c);
            B(x,y+.666,z,2.99,.47,2.24,dark);
            B(x,y+.91,z,3.28,.1,2.42,c);
            B(x,y+.65,z,.18,.57,2.39,c);
            for(const k of sides){
              B(x+k*2.42,y-.18,z,.22,.22,2.68,iron);
              R(x+k*1.61,y-.14,z-1.28,.32,.144,dark);
            }
          }
        }
      }
      for(const y of [7.72,8.55])B(0,y,5,14.1,.29,.85,A);
      for(let i=-6;i<=6;i++)B(i,8.15,5,.18,1.28,.3,T,false,i%2?.87:-.87);
      body(sweep(0),1.31,5,'Crane magnet',200,round(1.24,1.08),(b,c)=>{
        c(0,0,0,1.24,1.08,dark);
        c(0,.06,0,1.26,.53,T);c(0,.31,0,1.27,.08,A);
        c(0,3.45,0,.078,5.88,iron);b(0,6.43,0,1.62,.82,1.19,dark);
        for(const s of sides)b(s*.54,6.43,0,.19,.83,1.21,A);
      },{drive:(b,t)=>b.setNextKinematicTranslation({x:sweep(t),y:1.31,z:5}),hard:1});
      for(const z of [9,14])for(let i=-1;i<=1;i++)for(let j=0;j<(i?2:3);j++){
        body(i*1.78,.32+j*.63,z,target,6,round(.81,.61),(b,c,add)=>{
          add(new THREE.TorusGeometry(.54,.29,8,20).rotateX(Math.PI/2),0x222337);
          c(0,0,0,.35,.42,iron);c(0,0,0,.17,.49,dark);
          for(const s of sides)add(new THREE.TorusGeometry(.59,.032,5,18).rotateX(Math.PI/2).translate(0,s*.272,0),i?cream:A);
        },{prize:true,rest:.61,bouncy:true});
        lid('hubcap',12,.67,.06,.67,0xb5d8e1,()=>new THREE.CylinderGeometry(.27,.34,.06,16).translate(0,.25,0));
      }
    }else if(id==='lodge'){
      const snow=0xf6fcff;
      for(const s of sides){
        for(let j=0;j<7;j++){
          const x=s*(9+j%2*2.6),z=j*6-21;
          pole(x,1.5,z,.35,3,walnut);
          for(let i=0;i<3;i++){
            const y=2.4+i*1.46,r=2.27-.43*i;
            C(x,y,z,r,3.8,0x185253,.01);C(x,y+.53,z,r*.81,3.11,snow,.01);
          }
        }
        // Chalet walls, a snow-covered gable and warm windows.
        solid(s*9.58,2.9,22,7.4,5.8,5.8,walnut,oak);
        for(let i=0;i<10;i++)B(s*9.58,i*.56+.34,19.09,7.55,.16,.2,0x985638);
        for(const k of sides){
          const x=s*9.58+k*1.92;
          B(x,6.97,22,5.38,.58,7.76,snow,false,-k*.59);
          B(x,6.57,22,5.38,.26,7.76,walnut,false,-k*.59);
          B(x,3.25,18.91,2.3,2.32,.12,0xffb449,true);
          B(x,3.25,18.8,.14,2.37,.14,walnut);B(x,3.25,18.8,2.32,.14,.14,walnut);
        }
        for(let i=0;i<5;i++){
          const x=s*4.64,z=i*5-2;
          pole(x,1,z,.059,2,T);B(x-s*.47,1.57,z,.99,.69,.06,i%2?T:A);
          B(x-s*.47,1.57,z,.97,.111,.07,snow);
        }
      }
      const patrol=t=>4.52*Math.sin(1.47*t);
      body(0,.81,5.35,'Snowcat',180,cube(3.54,1.58,2.19),(b,c)=>{
        b(0,-.38,0,3.52,.77,2.19,dark);b(0,.04,0,3.35,.46,2.14,T);
        b(-.25,.5,0,1.62,.55,1.94,0x204466);b(-.25,.8,0,1.86,.13,2.06,snow);
        c(-.25,.98,0,.15,.28,gold);
        for(const s of sides)for(let j=-2;j<=2;j++)c(j*.68,-.37,s*1.1,.28,.08,iron,.28,Math.PI/2);
      },{drive:(b,t)=>b.setNextKinematicTranslation({x:patrol(t),y:.81,z:5.35}),hard:.86});
      // Low-friction toboggans funnel into a second line of parked sleds.
      for(let j=0;j<3;j++)for(let i=-1;i<=1;i++){
        body(i*1.61+(j%2?.66:0),.48,9+j*4,target,5,cube(1.31,.94,2.37),b=>{
          for(const s of sides){
            b(.52*s,-.39,0,.14,.16,2.37,iron);b(.52*s,-.19,0,.11,.33,1.86,T);
            b(.54*s,.24,.93,.12,.48,.12,walnut);
          }
          for(let n=-3;n<=3;n++)b(0,.01,n*.306,1.32,.15,.27,n%2?0xbb6537:gold);
          b(0,.37,.93,1.31,.22,.14,T);
        },{prize:true,slick:true,friction:.047});
        lid('snow',8,1.08,.32,1.5,snow,()=>new THREE.BoxGeometry(1.08,.32,1.5).translate(0,.24,0));
      }
    }else if(id==='museum'){
      for(const s of sides){
        for(let j=0;j<4;j++){
          const z=10*j-9,x=9.7*s;
          solid(x,.53,z,4.75,1.06,4.75,dark);C(x,1.1,z,2.27,.15,A);
          if(j%2){
            C(x,3.57,z,1.04,4.7,cream);C(x,6.86,z,1.04,1.88,T,.06);
            R(x,4.65,z-1.02,.42,.12,dark);
            for(const k of sides)B(x+k*1.06,2.17,z,.53,2.47,1,T,false,k*.34);
          }else{
            bulb(x,4.3,z,1.8,j?T:gold);
            put(new THREE.TorusGeometry(2.68,.16,8,36).rotateX(1.24).rotateZ(s*.53).translate(x,4.3,z),A,true);
          }
        }
        for(let j=0;j<29;j++)bulb(12.58*s,5+5.95*Math.abs(Math.sin(j*13)),j*1.84-26,.063+j%3*.03,cream,true);
      }
      // Rotate the entire arm about the ceiling pivot. The offset ball and
      // the visual bob trace the same arc in the physics world and on film.
      const angle=t=>.81*Math.sin(t*1.98);
      B(0,10.2,5,26,.39,.43,A,true);
      body(0,10,5,'Pendulum',180,()=>RAPIER.ColliderDesc.ball(1.16).setTranslation(0,-8.59,0),(b,c,add)=>{
        c(0,-4.25,0,.069,8.5,cream);add(new THREE.IcosahedronGeometry(1.16,2).translate(0,-8.59,0),gold);
        add(new THREE.TorusGeometry(1.15,.066,6,20).rotateX(Math.PI/2).translate(0,-8.59,0),T);
      },{drive:(b,t)=>{const a=angle(t)/2;b.setNextKinematicRotation({x:0,y:0,z:Math.sin(a),w:Math.cos(a)})},rest:.68,bouncy:true});
      for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){
        const color=[T,A,gold][(i+j+3)%3];
        body(i*1.54,.738,9+j*3.5+Math.abs(i)*.75,target,4,()=>RAPIER.ColliderDesc.ball(.73),(b,c,add)=>{
          add(new THREE.IcosahedronGeometry(.696,2),color);
          add(new THREE.TorusGeometry(.69,.047,6,24).rotateX(.69),cream);
        },{prize:true,bouncy:true,rest:.78});
        lid('atoms',8,1.41,.08,1.41,0x86fcff,()=>new THREE.TorusGeometry(.7,.043,6,24).rotateY(.93));
      }
    }else if(id==='superstore'){
      // Two independently timed lines of carts. Their movements are recorded
      // as rigid transforms, so scrubbing a replay never restarts the rush.
      for(const s of sides){
        const z=s<0?3.4:6.3;
        body(s*4.2,.71,z,'Express cart',34,cube(1.71,1.32,.89),(b,c)=>{
          for(const h of [-.13,.05,.26,.48])for(const d of sides)b(0,h,.43*d,1.62,.052,.055,cream);
          for(const d of sides){
            for(let i=0;i<=6;i++)b(-.75+.25*i,.18,.42*d,.045,.68,.04,iron);
            b(.76*d,.22,0,.07,.6,.83,T);b(-.8*s,.19,.37*d,.065,1,.06,dark);
            for(const x of [-.57,.57])c(x,-.54,.34*d,.15,.1,dark,.15,Math.PI/2);
          }
          b(-s*.83,.7,0,.12,.12,1,T);b(0,-.23,0,1.66,.18,.82,iron);
          for(let j=0;j<3;j++)b(-.47+.48*j,.27,0,.46,.83-j*.14,.62,[A,0x317be9,T][j]);
        },{drive:(b,t)=>b.setNextKinematicTranslation({x:s*4.2*Math.cos(t*(s<0?1.95:2.35)),y:.71,z})});
      }
      for(let i=-2;i<=2;i++)for(let n=0;n<3-Math.abs(i);n++){
        body(1.48*i,.48+.94*n,10.7,target,4.5,cube(1.44,.93,.73),(b)=>{
          b(0,0,0,1.44,.93,.73,0xd59c61);
          b(0,0,-.37,1.21,.77,.036,dark);
          for(const d of sides)b(.58*d,0,0,.067,.95,.8,A);
          b(-.32,.2,-.414,.35,.15,.01,cream);
        },{prize:true});
        lid('screen',13,1.07,.63,.73,0x28bccc,()=>new THREE.BoxGeometry(1.07,.63,.025).translate(0,.01,-.39));
        if(n%2===0){
          if(!pieces.has('violet')) pieces.set('violet',tint(pieces.get('screen').clone(),0x7351da));
          const cover=PROPS.at(-1).spill;
          cover.mesh.geometry=pieces.get('violet'); cover.color=0x7351da;
        }
      }
      for(const s of sides){
        for(let i=0;i<6;i++){
          const x=s*10.2,z=i*7.7-20;
          staticBox(x,2,z,1.44,2,3.74,{name:'Store shelf',hard:.82});
          for(const off of [-3.61,3.61])B(x,2,z+off,2.85,4,.17,dark);
          for(let row=0;row<4;row++){
            B(x,.13+.99*row,z,2.84,.16,7.28,T);
            for(let k=0;k<7;k++)B(x,.57+.99*row,z-3+1.01*k,2.67,.78,.94,[0x37b2d1,cream,0x94c652,T,A][(k+3*row+i)%5]);
          }
        }
        tag(s*8.8,4.9,13,5.8,2.3,'75% OFF','WHILE BONES LAST');
        tag(s*8.8,4.9,-4,5.8,2.3,'TODAY','ONE PER PERSON');
        for(let i=0;i<3;i++){
          const x=s*(2+i*2.1);
          solid(x,.56,19,1.23,1.12,4,iron);
          B(x,1.17,19,1.17,.13,3.92,dark);B(x,1.54,20,.72,.58,.28,dark);
          B(x,1.55,19.85,.6,.43,.033,0x9cdabb,true);
          B(x,2.3,20.36,.08,2.74,.08,iron);B(x,3.7,20.36,.55,.47,.55,A,true);
        }
      }
    }else if(id==='court'){
      for(let j=0;j<12;j++){
        const z=-2.51+j*.95, h=(12-j)*.235;
        solid(0,h/2,z,24,h,.949,j%2?0xc9b99f:0xd9ceba,{name:'Marble step',hard:1.05});
        B(0,h-.04,z+.484,23.9,.053,.034,gold);
      }
      for(const s of sides){
        for(let j=0;j<8;j++){
          const z=-20+j*6;
          pole(s*9.95,5.6,z,.63,11.2,cream);
          for(const y of [.37,10.87]){
            C(s*9.95,y,z,.94,.51,gold);C(s*9.95,y+.34,z,.79,.16,cream);
          }
          for(let i=0;i<12;i++){
            const a=i*Math.PI/6;
            C(s*9.95+.619*Math.cos(a),5.5,z+.619*Math.sin(a),.079,9.54,0xe2d5bf);
          }
        }
        for(let i=0;i<5;i++)seats(s*5.8,10.35+i*2.25,5.35,walnut);
        for(let j=0;j<15;j++)B(s*7.5,7.5,25.65+j*.04,.47,8,.12,j%2?T:0x5a1229);
      }
      solid(0,1.04,22.6,10,2.08,2.2,walnut,oak);
      B(0,2.14,22.6,10.4,.19,2.42,gold);
      for(let j=-4;j<=4;j++) B(j*1.1,1,21.43,.96,1.64,.16,0x874737);
      R(0,3.45,26.59,1.12,.086,A);B(0,3.41,26.55,.1,1.42,.14,A);
      B(0,3.88,26.54,1.52,.07,.13,A);
      for(const s of sides){B(s*.66,3.57,26.52,.046,.61,.1,A);B(s*.66,3.27,26.52,.64,.11,.1,A)}
      for(const z of [9.55,15.4])for(let j=-1;j<=1;j++)for(let n=0;n<2;n++){
        body(j*1.25,.345+.676*n,z,target,2.6,cube(1.14,.67,.81),b=>{
          b(0,0,0,1.14,.60,.81,0xe7c99c);
          b(0,-.032,-.417,.62,.24,.04,cream);b(0,.02,-.448,.33,.059,.026,T);b(0,-.11,-.448,.47,.039,.026,dark);
        },{prize:true,friction:.46});
        lid('files',9,1.16,.16,.84,cream,()=>new THREE.BoxGeometry(1.16,.16,.84).translate(0,.25,0));
      }
    }else if(id==='cruise'){
      // Rotate a collidable deck about its run axis. Ground sampling and
      // moving trolleys all use the same pose, with room underneath for roll.
      body(0,.65,9.55,'Promenade deck',800,cube(11.2,.34,22.7),b=>{
        b(0,-.016,0,11.2,.31,22.7,walnut);
        for(let i=0;i<28;i++)b(-5.4+.4*i,.135,0,.388,.073,22.69,i%2?0xb57849:0xc69261);
        for(const s of sides)b(s*5.4,.18,0,.22,.039,22.7,cream);
      },{drive:(b,t)=>{
        const a=rock(t)*.5;b.setNextKinematicRotation({x:0,y:0,z:Math.sin(a),w:Math.cos(a)});
      }});
      for(const s of sides){
        for(let i=0;i<8;i++){
          const z=i*5.9-23;
          B(s*13.3,1.5,z,.1,1,.1,cream);
          if(i%2)R(s*13.25,1.67,z,.62,.143,T);
        }
        B(s*13.3,2,-2,.18,.12,58,cream);
        for(let i=0;i<6;i++){
          const z=4.5*i-4;
          solid(s*9.3,.31,z,3.3,.62,1.52,cream);
          for(let j=0;j<10;j++)B(s*(8.03+.29*j),.68,z,.285,.1,1.49,j%2?cream:A);
          C(s*10.96,1.54,z,.064,3,iron);C(s*10.96,3,z,1.86,.91,i%2?T:cream,.11);
        }
        B(s*12.6,1.18,25,7,2.36,3.8,cream);
        for(let i=0;i<5;i++){const x=s*(8.6+i*1.1);
          B(x,3.01,25,.87,1.19,.45,0x16374d);R(x,2.95,24.7,.42,.07,A)}
        C(s*10,5.1,25,.9,5,cream);C(s*10,8.8,25,1.7,3.5,T);C(s*10,10.64,25,1.75,.54,dark);
      }
      solid(0,1.2,24.3,25,2.4,2,cream);B(0,2.72,24.45,25,1.04,.94,0x35628a);
      for(let i=-8;i<=8;i++)B(i*1.42,2.74,23.89,.14,1.12,.16,cream);
      // At the stern a shallow plunge pool sits just below the moving deck.
      // The water surface doubles as a low-severity contact.
      solid(0,.21,22.12,9.46,.42,2.21,0x1fafc3,{name:'Plunge pool',hard:.23});
      for(const s of sides){
        solid(s*4.85,.36,22.12,.25,.72,2.26,cream);
        for(let j=0;j<8;j++)B(s*(.36+j*.54),.435,22+.33*Math.sin(5*j),.41,.018,.044,0x93f5fa,true);
      }
      B(0,.45,23.23,9.93,.15,.13,cream);
      // A broad water plane hides the city floor around the liner.
      B(0,-1,0,180,.53,178,0x1688ac);
      // Service covers share their geometry. The chassis and dishes stay
      // with the real trolley even when a lid is knocked off the buffet.
      const lids=[];
      for (const d of sides) {
        lids.push(tint(new THREE.CylinderGeometry(.09,.31,.13,20).translate(d*.41,.46,0).toNonIndexed(),0xb2c8d2));
        lids.push(tint(new THREE.CylinderGeometry(.059,.059,.07,12).translate(d*.41,.54,0).toNonIndexed(),gold));
      }
      const covers=mergeGeometries(lids);
      for(let j=0;j<7;j++){
        body((j%3-1)*2.31,1.405,5.5+j*2.28,target,9,cube(1.74,1.14,1.04),(b,c)=>{
          for(const d of sides)for(const k of sides){
            b(d*.71,-.04,k*.4,.07,.87,.07,iron);
            c(d*.71,-.44,k*.4,.12,.13,dark,.12,Math.PI/2);
          }
          for(const h of [-.26,.19])b(0,h,0,1.77,.1,1.08,cream);
          for(const d of sides) {
            c(d*.41,.34,0,.36,.19,iron,.31);
            c(d*.41,.434,0,.29,.008,0xdb703c);
          }
        },{prize:true,friction:.56});
        const pr=PROPS.at(-1), top=new THREE.Mesh(covers,paint);
        top.name='buffet-covers'; top.castShadow=top.receiveShadow=true;
        pr.mesh.add(top);
        pr.spill={kind:'buffet',mesh:top,threshold:19,w:1.74,h:1.14,d:1.04,color:0xb2c8d2};
      }
    }else if(id==='wedding'){
      for(const s of sides){
        for(let j=0;j<8;j++)towerCloth(s*8.9,5.6*j-19);
        for(let j=0;j<6;j++){
          const z=5*j-5;
          for(let k=0;k<16;k++){
            const x=k*.75+.22,y=8.4+.019*x*x;
            B(s*x,y,z,.762,.038,.042,iron,false,s*x*.038);
            bulb(s*x,y-.18,z,.14,cream,true);
          }
        }
        for(let j=0;j<15;j++){
          const a=(j-7)*.16;
          bulb(s*(4+Math.cos(a)*1.63),3+Math.sin(a)*2,20,.33,j%2?cream:T);
        }
      }
      for(let i=0;i<20;i++){
        const a=i*Math.PI/19;
        flower(4.8*Math.cos(a),1.56+4*Math.sin(a),21,.38,i%2?T:cream);
      }
      for(const s of sides){pole(s*4.76,.86,21,.16,1.72,gold);B(s*4.76,.65,21,.69,1.3,.7,cream)}
      for(let j=0;j<5;j++){
        const r=1.43-j*.23;
        body(0,.35+.674*j,8,target,7-j,round(r,.67),(b,c)=>{
          c(0,0,0,r,.67,cream);
          c(0,-.211,0,r+.014,.11,j%2?gold:T);
          for(let i=0;i<12;i++)c(Math.cos(i*.524)*(r-.075),.294,Math.sin(i*.524)*(r-.075),.097,.086,T,.052);
        },{prize:true});
      }
      solid(0,.47,15.4,5.6,.94,1.74,cream,{name:'Gift table',hard:.53});
      for(let j=0;j<4;j++)for(let i=0;i<4-j;i++){
        body((i-(3-j)*.5)*.82,1.34+j*.778,15.4,'Champagne coupe',1.4,round(.4,.77),(b,c)=>{
          c(0,-.335,0,.27,.08,cream);c(0,-.154,0,.052,.36,gold);
          c(0,.18,0,.116,.36,gold,.389);c(0,.368,0,.391,.041,cream);
        },{rest:.32});
      }

    }else if(id==='studio'){
      // Two light rows of false fronts. The saloon doors are weighted at
      // the foot with a wider base so the set stands until contact.
      for(const s of sides){
        for(let j=0;j<4;j++){
          const x=s*9.52,z=j*9-9;
          solid(x,2.61,z,6.47,5.22,.26,j%2?0x995335:0xc08159,oak);
          B(x,5.19,z-.22,6.8,.3,.94,gold);
          B(x,1.37,z-.15,1.59,2.74,.15,walnut);
          for(const d of sides){
            B(x+d*2,2,z-.18,1.45,1.58,.17,0x4d657f);
            B(x+d*2,2,z-.29,.092,1.58,.06,cream);
            B(x+d*2,2,z-.29,1.45,.092,.063,cream);
            beam(x+d*2.91,4.5,z,x+d*2.91,.12,z+3,.09,walnut);
          }
        }
        for(let j=0;j<5;j++){
          const z=j*7-11,x=s*5.42;
          pole(x,3.4,z,.16,6.8,iron);
          for(const dx of sides)beam(x+dx*.68,0,z,x,1.97,z,.066,iron);
          B(x,6.9,z,.81,.83,.97,dark);
          B(x-s*.425,6.9,z,.085,.68,.71,cream,true);
        }
      }
      for(let j=0;j<2;j++)for(let i=-2;i<=2;i++){
        const center=!i,z=j*6.7+6.4,h=center?1.86:3.38;
        body(i*1.72,h/2+.023,z,target,center?5:9,cube(1.68,h,.68),b=>{
          b(0,-h/2+.095,0,1.65,.19,.67,walnut);
          for(let n=0;n<8;n++)b(n*.208-.728,0,0,.205,h,.21,n%2?0xc88355:0xa76541);
          if(!center){
            b(0,.37,-.117,1.24,1.55,.063,dark);
            for(const s of sides) b(.33*s,.37,-.16,.57,1.39,.038,j?0x68c1cf:0xf9b64e);
          }
          for(const s of sides)b(0,(h*.5-.24)*s,0,1.69,.18,.32,cream);
        },{prize:true,friction:.65,hard:.5});
      }
      for(const s of sides){
        pole(s*4.53,2.8,6.4,.18,5.6,walnut);
        B(s*4.53,5.74,6.4,.62,.45,.55,gold);
        for(let j=0;j<4;j++)B(s*(.4+j*1.13),4.04,6.4,1.06,.27,.51,j%2?dark:cream);
      }
      tag(0,5.13,6.4,8.7,1.93,'SALOON','STUNT DOUBLES ONLY');
      // Background stage flats and reel canisters.
      for(const s of sides){
        solid(s*6.2,1.22,22.76,3.2,2.44,1.42,dark);
        for(const h of [2.9,4.41])R(s*6.2,h,22.69,.81,.19,iron);
      }
    }else if(id==='site'){
      for(const s of sides){
        for(let j=0;j<4;j++){
          const z=9*j-17;
          for(const d of sides)pole(s*(10.52+d*1.62),6,z,.165,12,iron);
          for(let i=0;i<3;i++){
            const y=i*3.9+.35;
            solid(s*10.52,y,z,3.87,.37,8.73,0x888077);
            if(j!==3)for(const d of sides)beam(s*12.16,y,z+(d<0?0:9),s*12.16,y+3.9,z+(d<0?9:0),.126,A);
            B(s*8.62,y+.93,z,.14,.164,8.95,A);
          }
        }
        for(let i=0;i<4;i++){
          const x=s*5.13,z=i*4+5;
          solid(x,.6,z,.7,1.2,3.4,0xa09da1);
          B(x,1.25,z,.68,.12,3.4,T);
        }
        pole(s*2.96,3.34,6.4,.14,6.68,A);
      }
      body(0,.34+liftY(0),6.4,'Site hoist',570,cube(5.52,.68,3.59),b=>{
        b(0,0,0,5.52,.68,3.59,dark);
        for(let i=0;i<13;i++)b(-2.55+i*.425,0,0,.42,.7,3.61,i%2?A:dark);
        for(const s of sides)b(s*2.65,.37,0,.14,.08,3.6,T);
      },{drive:(b,t)=>b.setNextKinematicTranslation({x:0,y:.34+liftY(t),z:6.4}),rest:.58,bouncy:true});
      for(let j=0;j<3;j++)for(let i=-1;i<=1;i++){
        body(i*1.43+(j===1?.72:0),.662,j*3+10.3,target,9,round(.57,1.3),(b,c)=>{
          c(0,0,0,.55,1.3,T);
          for(const d of sides){c(0,.56*d,0,.57,.06,iron);c(0,.34*d,0,.56,.16,cream)}
        },{prize:true,hard:.72});
        lid('hardware',18,1.1,.032,1.1,iron,()=>new THREE.CylinderGeometry(.54,.54,.032,16).translate(0,.655,0));
      }
      for(let i=0;i<8;i++){
        B(-7,1+i*2,21.15,2.45,.16,2.49,A);
        for(const s of sides)beam(-7+s,1+i*2,20,-7-s,3+i*2,20,.087,A);
      }
      for(const s of sides)pole(-7+s,8.97,20,.12,17.94,A);
      B(.2,17.4,21,24,.96,2.25,A);B(-10.3,16.4,21,4,1.28,2.31,iron);
      B(-5.25,15.87,21,2.42,2.17,2.41,dark);B(-5.25,16.04,19.75,1.89,1.53,.12,0x6e9ead);
      for(const s of sides){
        body(s*1.72,.56,18.1,'Site barricade',7,cube(3.25,1.1,.43),b=>{
          b(0,0,0,3.25,1.1,.43,T);
          for(let i=-3;i<=3;i++)b(i*.46,.11,-.221,.23,.41,.029,cream);
          b(0,-.46,0,3.27,.17,.49,dark);
        });
        PROPS.at(-1).mesh.name='gate-cover';
        PROPS.at(-1).fragile={kind:'gate',w:3.25,h:1.1,d:.43,color:T};
      }
      // Swing a suspended girder under the jib. Keep the cable attachment
      // at the pivot by rotating the translation as well as the mesh.
      const cable=15.48;
      body(0,17.1-cable,20,'Swinging girder',475,cube(4.88,.94,1.34),(b,c)=>{
        for(const s of sides){
          b(0,.41*s,0,4.88,.12,1.34,T);
          c(0,cable/2,s*.44,.046,cable,dark);
        }
        b(0,0,0,4.88,.86,.36,A);
        for(let j=-3;j<=3;j++)b(j*.74,0,0,.16,.76,1.32,dark);
      },{drive:(b,t)=>{
        const a=.389*Math.sin(1.43*t);
        b.setNextKinematicTranslation({x:Math.sin(a)*cable,y:17.1-Math.cos(a)*cable,z:20});
        b.setNextKinematicRotation({x:0,y:0,z:Math.sin(a/2),w:Math.cos(a/2)});
      },hard:.92});
    }else if(id==='village'){
      for(const s of sides){
        for(let i=0;i<7;i++){
          const z=-19+6.64*i,x=s*11.84;
          solid(x,2.12,z,3,4.24,6.4,i%2?0xf1ad92:cream);
          B(x,4.65,z,4.58,.87,6.54,0xc45c3b);
          for(const d of sides){
            B(s*10.29,2.6,z+d*1.56,.18,1.82,1.21,0x316072);
            B(s*10.17,2.6,z+d*1.56,.14,.13,1.34,cream);
            B(s*10.17,2.6,z+d*1.56,.16,1.95,.1,cream);
          }
          palm(s*9.5,z+3.16);staticCyl(s*9.5,2.8,z+3.16,2.8,.29,wall);
          seats(s*8.03,z,2.02,0x58b8b7);
        }
        for(let i=0;i<7;i++){
          const x=s*(4.21+i*.43);
          bulb(x,1.43,24.3,1.32,0x457d37);
        }
      }
      body(5.67,1.07,4,'Golf cart',339,cube(3.13,2.08,1.75),(b,c)=>{
        b(0,-.56,0,3.16,.33,1.79,cream);
        for(const s of sides)for(const d of sides){
          c(1.05*s,-.65,.786*d,.39,.37,dark,.39,Math.PI/2);
          c(1.05*s,-.65,.983*d,.19,.04,cream,.19,Math.PI/2);
          b(1.16*s,.18,.75*d,.071,1.49,.073,iron);
        }
        b(.45,-.21,0,1.23,.46,1.43,0x26726d);b(.93,.14,0,.21,.79,1.43,cream);
        b(-1.13,-.23,0,1.04,.49,1.8,T);b(0,.97,0,3.31,.19,1.93,A);
      },{drive:(b,t)=>b.setNextKinematicTranslation({x:5.67*Math.cos(1.62*t),y:1.07,z:4}),rest:.65,bouncy:true});
      for(let j=0;j<3;j++)for(let i=-j;i<=j;i++){
        body(i*1.74,.203,8.63+j*2.42,target,6,round(.76,.38),(b,c)=>{
          c(0,0,0,.76,.38,(i+j)%2?A:T);c(0,.193,0,.57,.016,cream);c(0,.201,0,.41,.012,dark);
        },{prize:true,friction:.065,slick:true,rest:.76,bouncy:true});
      }
    }else if(id==='funeral'){
      for(const s of sides){
        for(let i=0;i<9;i++){
          const z=-2+i*2.74;
          seats(s*6.04,z,6.33,0x704131);
          const x=s*11.63;
          B(x,4.7,z,.17,8.9,2.58,0x221a36);
          for(let k=0;k<5;k++){
            B(x-s*.14,4.97,z+.43*(k-2),.09,6.92-.61*Math.abs(k-2),.4,[0x8657ad,0xf08a71,A,0x54b8be,0x715ed9][k],true);
            B(x-s*.21,4.11,z+.43*(k-2),.069,.25,.4,dark);
          }
        }
        for(let i=0;i<7;i++){
          const z=-12+5.2*i;
          C(s*4.27,10.15,z,.045,4,dark);C(s*4.27,8.45,z,.63,.67,cream,.24);
          bulb(s*4.27,8.19,z,.21,A,true);
        }
        for(let j=0;j<8;j++){
          const x=s*(4.33+j*.68),h=7.97-Math.sin(j*.55)*3.8;
          pole(x,h/2,23.5,.32,h,gold);
          C(x,h+.022,23.5,.258,.041,dark);
        }
      }
      // Unoccupied casket on a freely rolling bier.
      body(0,.734,5.8,'Empty casket',23,cube(1.51,1.44,3.48),(b,c)=>{
        b(0,-.29,0,1.54,.15,3.51,iron);b(0,.11,0,1.44,.69,3.43,walnut);
        b(0,.51,0,1.53,.17,3.46,0xa7653e);b(0,.62,0,1.18,.14,3.14,walnut);
        for(const s of sides){
          b(.77*s,.21,0,.066,.088,3.5,gold);
          for(const d of sides)c(s*.61,-.55,1.21*d,.18,.13,dark,.18,Math.PI/2);
        }
        b(0,.688,0,.3,.079,1.09,0x367243);
        for(let i=-2;i<3;i++)c(i*.071,.746,i*.193,.136,.13,i%2?cream:0xeb5f88);
      },{friction:.07,slick:true});
      for(let j=0;j<3;j++)for(let i=-1;i<=1;i++){
        const x=i*1.56;
        body(x,1.08,10+j*3.7,target,5,cube(1.22,2.13,.9),(b,c,add)=>{
          for(const s of sides)b(s*.42,-.45,.03,.081,1.17,.1,walnut);
          b(0,-1,0,1.18,.12,.89,walnut);b(0,-.11,0,1.17,.14,.12,gold);
          add(new THREE.TorusGeometry(.48,.15,6,16).translate(0,.39,0),0x236044);
          for(let k=0;k<10;k++)add(new THREE.IcosahedronGeometry(.147,0).translate(.49*Math.sin(.628*k),.39+.49*Math.cos(.628*k),-.117),k%2?cream:T);
        },{prize:true});
      }
      tag(0,2.7,25.9,6.12,1.76,'QUIET PLEASE','OTHER PEOPLE ARE RESTING');
    }
  }
  const rock=t=>.093*Math.sin(t*1.92);
  const liftY=t=>1.79*(1-Math.cos(t*2.44));
  // The platform stops independently of the simulation in settle. Use
  // the recorded drive time when sampling the ground under replay poses.
  const time=()=>Replay.tripTime ?? RUN?.trip?.t ?? 0;
  const ground={
    court:(x,z)=>Math.abs(x)<=12&&z>=-2.985&&z<8.415?(12-Math.floor((z+2.985)/.95))*.235:0,
    cruise:(x,z)=>Math.abs(x)<=5.6&&z>=-1.8&&z<=20.9 ? .82+x*Math.tan(rock(time())) : Math.abs(x)<4.74&&z>=21&&z<23.25 ? .42 : 0,
    site:(x,z)=>Math.abs(x)<=2.76&&Math.abs(z-6.4)<=1.795 ? .68+liftY(time()):0
  };
  const crowd={scrapyard:[],lodge:[7,7.65],museum:[6.15,6.95],superstore:[6.2,7.1],wedding:[6.16,6.94],studio:[],cruise:[6.2,6.96],village:[],funeral:[],court:[],site:[6.15,6.95]};
  for(const [id,data] of Object.entries(sets)){
    Roadshow.register(id,data,{
      floor:(g,w,h,...colors)=>floor(id,g,w,h,...colors),
      track:hex(id==='court'||id==='wedding'||id==='funeral'?data[7]:dark),
      build:kit=>buildSet(id,kit),groundAt:ground[id],crowd:crowd[id]
    });
  }
  return {goals};
})();
