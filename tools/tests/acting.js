// Render each painted face in neutral and startled states. Shader errors are
// reported through the WebGL console, which pageerror alone does not capture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const riders = ['meshy','patient',...Object.keys(require('../../src/tripo-riders.json'))];
(async () => {
  const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:800,height:600}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',volume:0}));
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-drill-v1',JSON.stringify({days:{},streak:0,lastMet:'',patient:true}));
    });
    const origin=process.env.FF_TEST_URL || await require('./game-origin.cjs')();
    await page.goto(origin+'?nointro',{timeout:150000});
    await page.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
    await page.evaluate(()=>{FF.manualFrames=true});
    for(const id of riders){
      await page.evaluate(id=>FF.setRiderStyle(id),id);
      await page.waitForFunction(id=>FF.MeshyRider.skin===id,id,{timeout:120000});
      const states=await page.evaluate(shots=>{
        const {RiderMotion:motion,MeshyRider:skin,renderer,scene,camera,RV}=FF;
        const result=[];
        let neutral;
        for(const face of ['happy','scared','pain','ko','relief']){
          FF.setFace(face);
          motion.acting.set(face==='happy'||face==='relief'?0:1,face==='pain'?1:0,0,0);
          skin.sync();
          camera.position.copy(RV.head.g.position).add(new FF.THREE.Vector3(0,.03,1.5));
          camera.lookAt(RV.head.g.position);
          renderer.render(scene,camera);
          const gl=renderer.getContext(), pixels=new Uint8Array(160*120*4);
          gl.readPixels(Math.floor(gl.drawingBufferWidth/2)-80,Math.floor(gl.drawingBufferHeight/2)-60,
            160,120,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          if(!neutral) neutral=pixels;
          let changed=0;
          for(let i=0;i<pixels.length;i+=4)
            if(Math.abs(pixels[i]-neutral[i])+Math.abs(pixels[i+1]-neutral[i+1])+Math.abs(pixels[i+2]-neutral[i+2])>15)changed++;
          result.push([FF.face,skin.active,renderer.info.render.calls>0,
            shots ? renderer.domElement.toDataURL('image/png') : null,changed]);
        }
        return result;
      },Boolean(process.env.FF_ACTING_SHOTS));
      assert.deepEqual(states.map(([face,active,drawn])=>[face,active,drawn]),
        ['happy','scared','pain','ko','relief'].map(f=>[f,true,true]));
      assert.ok(states.slice(1).every(s=>s[4]>10),id+' must visibly change expression');
      if(process.env.FF_ACTING_SHOTS){
        const fs=require('node:fs'),dir=process.env.FF_ACTING_SHOTS;
        fs.mkdirSync(dir,{recursive:true});
        for(const [face,,,image] of states)
          fs.writeFileSync(dir+'/'+id+'-'+face+'.png',Buffer.from(image.split(',')[1],'base64'));
      }
      console.log('PASS face',id);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
