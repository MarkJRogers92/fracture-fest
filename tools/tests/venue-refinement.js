// Exercise saved progress in the actual course drawer and launch directly from the filtered list.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
async function checkDrawer(){
  const el=id=>document.getElementById(id), click=id=>el(id).click();
  const card=id=>document.querySelector('[data-course="'+id+'"]');
  const visible=node=>!!node.getClientRects().length;
  const check=(condition,why)=>{if(!condition)throw Error(why)};
  FF.manualFrames=true;
  document.querySelector('[data-mode="arcade"]').click();
  click('venue-change');
  check(visible(el('unfinished-courses')),'missing filter');
  check(card('plaza').dataset.progress==='3/3'&&card('garage').dataset.progress==='1/3','wrong ride or rules');
  await window.drawerShot?.('courses');
  click('unfinished-courses');
  check(!visible(card('plaza'))&&visible(card('garage')),'completed card still visible');
  check(visible(card('museum')),'mutator records carried into standard list');
  const first=document.querySelector('#course-picker .course:not(.mastered):not([hidden]):enabled');
  first.focus();
  first.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowLeft',bubbles:true}));
  check(visible(document.activeElement)&&document.activeElement.dataset.course==='museum','filtered wrap');
  click('venue-jump');
  check(document.activeElement===card('scrapyard')&&visible(card('plaza')),'jump failed to clear filter');
  click('unfinished-courses');card('garage').click();
  check(FF.course.id==='garage'&&!el('course-picker').classList.contains('unfinished'),'selection did not restore lineup');
  click('venue-change');
  document.querySelector('#course-cats [data-cat="chain"]').click();
  check(visible(el('chain-picker')),'missing chain courses');
  el('venue-drawer').querySelector('.drawer-back').click();
  document.querySelector('[data-mode="safety"]').click();click('venue-change');
  check(visible(card('plaza'))&&!visible(el('chain-picker'))&&!visible(el('course-cats')),'chain courses leaked into trials');
  check(!visible(el('unfinished-courses'))&&!card('garage').dataset.progress,'arcade state leaked into trials');
  el('venue-drawer').querySelector('.drawer-back').click();
  document.querySelector('[data-mode="arcade"]').click();
  card('plaza').click();
  return {selected:FF.course.id,quality:el('quality').value};
}
module.exports=checkDrawer;
if(require.main===module)(async()=>{
  const url=process.env.FF_TEST_URL||await require('./game-origin.cjs')();
  const b=process.env.FF_BROWSER==='webkit'?await webkit.launch():await chromium.launch({
    executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'balanced',rider:'classic',volume:0}));
      localStorage.setItem('ff-course-records-v1',JSON.stringify({
        plaza:{best:25000,cleared:['huck','rail','score']},garage:{best:8500,cleared:['bus']},
        'museum+moon':{best:30000,cleared:['send','combo','scatter','cascade']}}));
    });
    await p.goto(url+'?nointro&balanceSeed=drawer',{timeout:180000});
    await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:180000});
    const result=await p.evaluate(checkDrawer);
    assert.equal(result.selected,'plaza');
    assert.deepEqual(errors,[]);
    console.log('PASS course filter, rules, navigation and Safety reset');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
