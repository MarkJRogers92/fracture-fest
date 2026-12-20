// Browser smoke test. Real Arcade crash, rewindable cart inset, 9:16 default,
// reduced-motion weekly recap and persistent replay after a page reload.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:!!localStorage.getItem('ff-tv-v1')}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    const ready=async()=>{
      await page.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
      await page.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;});
    };
    const url=await require('./game-origin.cjs')();
    await page.goto(url+'?nointro&balanceSeed=studio',{timeout:150000});await ready();
    const result=await page.evaluate(()=>{
      const get=id=>document.getElementById(id),click=id=>get(id).click(),step=t=>FF.advance(t,60,false);
      click('startbtn');step(.25);FF.key('Space');step(.73);FF.key('Space','keyup');
      let sent=false;
      for(let i=0;i<1800&&FF.G.state!=='report';i++){
        if(!sent&&FF.G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.6){
          FF.key('Space');FF.key('Space','keyup');sent=true;
        }
        step(1/60);
      }
      const stored=JSON.parse(localStorage.getItem('ff-tv-v1'));
      click('replaybtn');click('replay-reel');click('replay-peak');
      const panel=get('tv-cart'),r=panel.getBoundingClientRect(),s=get('replay-bug').getBoundingClientRect();
      const shown=!panel.hidden&&r.right<=innerWidth&&r.left>=s.right&&r.bottom<document.querySelector('.replay-console').getBoundingClientRect().top;
      const pixels=panel.toDataURL(),anchor=FF.Replay.sim;
      click('replay-tv');const off=panel.hidden;
      click('replay-tv');const restored=!panel.hidden&&FF.Replay.sim===anchor&&pixels===panel.toDataURL();
      FF.Replay.seek(0);click('replay-peak');
      const rewound=FF.Replay.sim===anchor&&pixels===panel.toDataURL();
      const portrait=get('replay-format').value;
      click('replay-back');
      return {shown,off,restored,rewound,portrait,size:stored.length,state:FF.G.state};
    });
    assert.deepEqual(result,{shown:true,off:true,restored:true,rewound:true,portrait:'portrait',size:1,state:'report'});
    await page.reload({timeout:150000});await ready();
    const recap=await page.evaluate(()=>{
      const get=id=>document.getElementById(id),tv=FF.Replay.tv;
      tv.open();
      const shown=tv.visible&&!get('tv-monitor').hidden&&get('tv-play').textContent==='Play';
      const art=get('tv-monitor').toDataURL(),bar=get('tv-time');
      bar.value=0;bar.dispatchEvent(new Event('input'));
      const changed=get('tv-monitor').toDataURL()!==art;
      if(!get('tv-desk').querySelector('b').textContent||!get('tv-call').textContent.includes('June'))throw Error('desk');
      get('tv-interview').click();
      if(!get('tv-call').textContent.startsWith('Rider · Classic'))throw Error('interview');
      get('tv-exam').click();
      if(!get('tv-call').textContent.includes('closing speed')||get('tv-play').textContent!=='Pause')throw Error('impact lab');
      get('tv-bloopers').click();
      const back=get('tv-monitor').toDataURL()!==''&&get('tv-bloopers').getAttribute('aria-pressed')==='true';
      return {shown,changed,back,width:get('tv-studio').scrollWidth<=get('tv-studio').clientWidth};
    });
    assert.deepEqual(recap,{shown:true,changed:true,back:true,width:true});
    if(process.env.FF_SHOTS)await page.screenshot({path:path.join(process.env.FF_SHOTS,'weekly-tv.png'),timeout:90000});
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>FF.Replay.tv.visible),false);
    assert.deepEqual(errors,[]);
    console.log('PASS FF TV weekly recap, saved telemetry, cart inset, portrait default, reduced motion');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
