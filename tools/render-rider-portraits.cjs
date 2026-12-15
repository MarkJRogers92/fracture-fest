// Run after npm run build. Render from the shipped rig, including the face
// shaders and bind corrections. Rebuild once to pick up the new WebP files.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./tests/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: {width: 720, height: 480} });
    page.on('pageerror', e => console.error(e.message));
    page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',motion:true}));
      localStorage.setItem('ff-drill-v1',JSON.stringify({days:{},streak:0,lastMet:'',patient:true}));
    });
    await page.goto(pathToFileURL(path.resolve('index.html')).href+'?nointro&balanceSeed=studio');
    await page.waitForFunction(()=>window.FF && !FF.G.splash, null, {timeout:120000});
    await page.evaluate(()=>{ FF.manualFrames=true; FF.RiderStudio.save(); });
    fs.mkdirSync('assets/portraits',{recursive:true});
    for (const id of ['classic','meshy','patient',...Object.keys(require('../src/tripo-riders.json'))]) {
      await page.evaluate(id => FF.setRiderStyle(id),id);
      await page.waitForFunction(id=>id==='classic'||FF.MeshyRider.skin===id,id);
      const png = await page.evaluate(async id => {
        FF.Outfits.apply();
        const photo = await FF.RiderStudio.shoot(0, ['gram','crew','meshy'].includes(id) ? .34 : -.36, true);
        const from = document.createElement('canvas'), dst = document.createElement('canvas');
        from.width = from.height = dst.width = dst.height = photo.width;
        from.getContext('2d').putImageData(photo,0,0);
        const ctx=dst.getContext('2d');
        ctx.translate(0,dst.height); ctx.scale(1,-1); ctx.drawImage(from,0,0);
        return dst.toDataURL('image/webp',.92);
      },id);
      if (!png.startsWith('data:image/webp;base64,')) throw Error('WebP unavailable');
      fs.writeFileSync('assets/portraits/'+id+'.webp',Buffer.from(png.split(',')[1],'base64'));
      console.log(id, png.length);
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
