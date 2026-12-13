import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import {seededRandom} from '../../src/modules/seeded-random.mjs';

const source=readFileSync(new URL('../../src/59s-cascade.js',import.meta.url),'utf8');
const V3=(...a)=>new THREE.Vector3(...a);
const body=()=>({p:V3(0,0,-20),v:V3(0,0,0),translation(){return this.p},linvel(){return this.v}});
function run(id='plaza'){
  const label={append:node=>{node.parentNode=label;}};
  const document={head:{append(){}},createElement:()=>({remove(){this.parentNode=null;}})};
  const env={
    THREE,V3,document,seededRandom,$:()=>label,scene:new THREE.Scene(),
    std:color=>new THREE.MeshStandardMaterial({color}),INK_DEPTH:{},
    SFX:{play(){}},settings:{motion:false},spawnText(){},groundAt:()=>0,
    clamp:THREE.MathUtils.clamp,fmt:n=>n.toLocaleString('en-US'),
    makeTex:()=>new THREE.Texture(),
    G:{simT:1,state:'ragdoll',riderAttached:false},RUN:{score:7,style:{},glass:new Set()},
    Replay:{},Circuit:{},StuntSchool:{},LaneParty:{},activeCourse:{id,lip:-6},
    RB:{chest:body(),pelvis:body(),head:body(),footL:body(),footR:body()},cartBody:body()
  };
  const c=runInNewContext(source+'\nCascade',env);
  c.reset();
  const meshes=()=>env.scene.children.map(m=>{
    assert.ok(m.count<=m.instanceMatrix.count);
    const values=m.instanceMatrix.array.slice(0,m.count*16);
    assert.ok(values.every(Number.isFinite));
    return values;
  });
  const advance=(n)=>{for(let i=0;i<n;i++){env.G.simT+=1/120;c.step();}c.update();};
  return {env,c,meshes,advance};
}

test('Each of the ten original venues has reachable breakaways. Rewinds and retries do not bill twice',()=>{
  const targets={plaza:[-1.7,8.05],'loading-dock':[.1,5.8],skatepark:[.45,7.96],garage:[0,4.46],
    carwash:[0,7.6],ramp:[0,33.6],mall:[0,6.46],airport:[0,9.57],bowling:[0,14.6],barn:[0,4.75]};
  for(const [id,[x,z]] of Object.entries(targets)){
    const {env,c,meshes,advance}=run(id),before=meshes();
    env.cartBody.p.set(x,.6,z);env.cartBody.v.set(0,-1,11);
    advance(1);
    assert.ok(env.RUN.property.hits>0,id);
    const initial=env.RUN.property.hits;
    env.cartBody.p.z=100;
    advance(60);
    const {hits,total,items,best}=env.RUN.property,after=meshes();
    assert.ok(hits>initial&&best>=2,id+' cascaded');
    assert.equal(total,items.reduce((sum,i)=>sum+i.cost,0));
    assert.notDeepEqual(after,before);
    const old=c.snapshot(),time=env.G.simT;
    env.Replay.active=true;
    c.play(old,.1);
    assert.deepEqual(meshes(),before,id+' rewind');
    c.play(old,time);
    assert.deepEqual(meshes(),after,id+' repeat');
    env.Replay.active=false;
    advance(360);
    assert.equal(env.RUN.property.total,total);
    assert.equal(env.RUN.score,7);
    c.reset();
    assert.equal(env.RUN.property.total,0);
    assert.deepEqual(meshes(),before,id+' retry');
    c.play(old,time);
    assert.deepEqual(meshes(),after,id+' best');
    c.update(); assert.deepEqual(meshes(),before,id+' leave best');
    c.hide(); assert.equal(c.snapshot(),null);assert.ok(env.scene.children.every(m=>!m.visible));
  }
});

test('Folding a table requires a direct rider strike for a finisher',()=>{
  for(const rider of [true,false]){
    const {env,advance}=run();
    const source=rider?env.RB.footL:env.cartBody;
    source.p.set(-1,.76,10.4);source.v.set(2,-7,2);
    advance(1);
    assert.equal(env.RUN.property.table,rider);
    assert.equal(env.RUN.property.items[0].name,'Folding table');
    assert.equal(env.RUN.property.total,360);
  }
});

test('Bill for stock damage is separate from points. Modes and reduced motion stay isolated',()=>{
  const {env,c,advance,meshes}=run('barn');
  env.settings.motion=true;
  env.RUN.barnGoods=2;env.RUN.barnShelves=1;
  env.RUN.wrecks=1;env.RUN.glass.add('terminal-1');
  advance(60);
  assert.equal(env.RUN.property.hits,5);
  assert.match(c.report(),/Spoiled merchandise × 2/);
  const before=meshes();
  c.impact({name:'Floor'},16,V3(0,.3,4.75));
  advance(100);assert.notDeepEqual(meshes(),before);
  assert.equal(env.RUN.score,7);
  for(const obj of [env.StuntSchool,env.LaneParty,env.Circuit]){
    obj.active=obj.current=true;c.reset();
    assert.equal(env.RUN.property,null);
    obj.active=obj.current=false;
  }
  env.RUN.style=null;c.reset();assert.equal(env.RUN.property,null);
  assert.equal(c.report(),'');
  env.RUN.style={};env.activeCourse.id='not-a-course';c.reset();assert.equal(env.RUN.property,null);
});

test('Parkade roof deformation affects the right batch segment and restores exactly after seeking',()=>{
  const {env,c,advance}=run('garage');
  const car={index:2,x:-1.4,z:7.4,lights:[]};
  const geo=new THREE.BoxGeometry(1,1,1).translate(0,1,0),p=geo.attributes.position;
  const panel=geo.clone();panel.userData.parked=car;
  c.bindCabins({geometry:geo},[panel]);
  const original=p.array.slice();
  c.impact({car},12,V3(-1.4,1.4,7.4));
  c.impact({car},15,V3(-1.4,.9,7.4));
  advance(32);
  assert.equal(env.RUN.property.hits,1);
  const dent=p.array.slice();
  assert.notDeepEqual(dent,original);
  c.play(c.snapshot(),.1);
  assert.deepEqual(p.array,original);
  c.update();assert.deepEqual(p.array,dent);
  c.hide();assert.deepEqual(p.array,original);
});
