const fs=require('node:fs');
const esbuild=require(process.cwd()+'/node_modules/esbuild');
const path=require('node:path');
// Run from the project root. Serve ../qa23/dist only on a fresh test origin.
// All game logic is real. Only the GPU passes are replaced for this smoke test.
fs.cpSync('dist','../qa23/dist',{recursive:true});
const files=fs.readdirSync('src').filter(x=>x.endsWith('.js')).sort();
const source=files.map(f=>fs.readFileSync('src/'+f,'utf8')).join('\n');
esbuild.build({stdin:{contents:'const __bootStep=async()=>{};\n'+source,resolveDir:path.resolve('src')},format:'esm',bundle:true,outfile:'../qa23/dist/logic.js',
 plugins:[{name:'logic-test',setup(b){
 b.onResolve({filter:/^three$/},args=>args.namespace==='file'&&args.importer.includes('node_modules')?undefined:({path:'renderer',namespace:'stub'}));
 b.onResolve({filter:/^three\/addons\/postprocessing\/EffectComposer.js$/},()=>({path:'composer',namespace:'stub'}));
 b.onLoad({filter:/.*/,namespace:'stub'},args=>({resolveDir:process.cwd(),contents:args.path==='composer'?`export class EffectComposer{constructor(r,t){this.readBuffer=t}setPixelRatio(){}setSize(w,h){this.readBuffer.setSize(w,h)}addPass(){}render(){}}`:`
 export * from './node_modules/three/build/three.module.js';
 export class WebGLRenderer{
   constructor({canvas}){this.domElement=canvas;this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>4}}
   setPixelRatio(n){this.n=n}getPixelRatio(){return this.n}
   setSize(w,h){this.domElement.width=w*this.n;this.domElement.height=h*this.n}
   getContext(){return {compileShader(){}}}
   compile(){}render(){}setRenderTarget(){}getRenderTarget(){return null}
   getViewport(){}getScissor(){}getScissorTest(){return false}setScissor(){}setScissorTest(){}setViewport(){}
 }
 export class PMREMGenerator{fromScene(){return {texture:null,dispose(){}}}}
 `}))
 }}]
}).then(()=>{
 const gameURL=`game.js?v=${require('../../package.json').version}`;
 let page=fs.readFileSync('dist/index.html','utf8')
 .replace(`<link rel="modulepreload" href="${gameURL}">`,'')
 .replace(`<script type="module" src="${gameURL}"></script>`,`<script>
 localStorage.setItem('ff-tutorial-v1','done');localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',volume:0}));
 history.replaceState(null,'','?nointro&balanceSeed=preview');
 </script><script src="runner.js"></script><script type="module" src="logic.js"></script>`);
 fs.copyFileSync('tools/tests/release-23.js','../qa23/dist/runner.js');
 fs.writeFileSync('../qa23/dist/index.html',page);
});
