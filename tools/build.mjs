import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const files = (await readdir('src')).filter(file => file.endsWith('.js')).sort();
// Loading progress: between source files the module yields to the page so the splash screen can paint its
// progress bar. Each step names what the next file builds; files without a label share the previous step.
const bootLabels = {
  '11': 'Setting the sun', '19': 'Planting the trees', '20': 'Pouring the concrete', '21': 'Waxing the skatepark',
  '22': 'Painting parking lines', '23': 'Filling the car wash', '24': 'Mopping the hospital ramp', '30': 'Assembling the patient',
  '36': 'Oiling the wheels', '40': 'Calibrating gravity', '50': 'Tuning the screams', '54': 'Stocking the gear shop',
  '56': 'Briefing the safety inspector', '57': 'Rewinding the tapes', '59': 'Teaching the crowd to cheer', '60': 'Opening the doors',
};
const texts = await Promise.all(files.map(file => readFile('src/' + file, 'utf8')));
const bootPrelude = 'const __bootStep = (p, label) => { try { window.__boot?.(p, label); } catch {} return new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 60); }); };\n';
const usedLabels = new Set();
const source = bootPrelude + texts.map((text, i) => {
  const label = bootLabels[files[i].slice(0, 2)];
  const fresh = label && !usedLabels.has(label) && usedLabels.add(label);
  return (fresh && i ? `await __bootStep(${(0.08 + 0.8 * i / files.length).toFixed(3)}, ${JSON.stringify(label + '…')});\n` : '') + text;
}).join('\n');
const result = await build({
  stdin: { contents: source, sourcefile: 'fracture-fest.js', resolveDir: resolve('src') },
  bundle: true,
  format: 'esm',
  target: ['chrome105', 'safari16', 'firefox115'],
  minify: true,
  legalComments: 'none',
  write: false,
});
const fonts = [
  ['Bungee', 'bungee', 400],
  ['Inter', 'inter', 400],
  ['Inter', 'inter', 600],
  ['Inter', 'inter', 800],
  ['Permanent Marker', 'permanent-marker', 400],
];
const fontCSS = (await Promise.all(fonts.map(async ([family, pkg, weight]) => {
  const font = await readFile(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.woff2`);
  return `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")}`;
}))).join('\n');
const licenses = [
  ['Three.js', 'three/LICENSE'],
  ['Rapier', '@dimforge/rapier3d-compat/LICENSE'],
  ['Bungee', '@fontsource/bungee/LICENSE'],
  ['Inter', '@fontsource/inter/LICENSE'],
  ['Permanent Marker', '@fontsource/permanent-marker/LICENSE'],
];
const notices = await Promise.all(licenses.map(async ([name, path]) => name + '\n' + await readFile('node_modules/' + path, 'utf8')));
const head = (await readFile('src/00-head.html', 'utf8')).replace('/* OFFLINE_FONTS */', fontCSS);
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const rider = (await readFile('assets/rider.glb')).toString('base64');
const medic = (await readFile('assets/medic.glb')).toString('base64');
const patient = (await readFile('assets/patient.glb')).toString('base64');
// the security guard is optional: without his asset the game simply leaves him out
const optional = (file, id) => readFile(file).then(b => `\n<script type="application/octet-stream" id="${id}">${b.toString('base64')}</script>`, () => '');
const guard = await optional('assets/guard.glb', 'meshy-guard-glb');
// so is the car wash attendant
const attendant = await optional('assets/attendant.glb', 'meshy-attendant-glb');
// fans whose asset is missing are left out; the game loads the ones that are there
const fans = (await Promise.all(['a', 'b', 'c', 'd', 'e'].map(async k => { try { return `<script type="application/octet-stream" id="meshy-fan-${k}-glb">${(await readFile(`assets/fan-${k}.glb`)).toString('base64')}</script>`; } catch { return ''; } }))).filter(Boolean);
// sound effect samples (assets/sfx/*.mp3) ride along as one JSON block of base64 strings
const sfxFiles = (await readdir('assets/sfx')).filter(file => file.endsWith('.mp3')).sort();
const sfx = Object.fromEntries(await Promise.all(sfxFiles.map(async file => [file.slice(0, -4), (await readFile('assets/sfx/' + file)).toString('base64')])));
const html = head.replace('<!-- RIDER_ASSET -->', `<script type="application/octet-stream" id="meshy-rider-glb">${rider}</script>\n<script type="application/octet-stream" id="meshy-medic-glb">${medic}</script>\n<script type="application/octet-stream" id="meshy-patient-glb">${patient}</script>${guard}${attendant}\n${fans.join('\n')}\n<script type="application/json" id="sfx-data">${JSON.stringify(sfx)}</script>`) + script + '\n</script>\n<!--\n' + notices.join('\n\n') + '\n-->\n</body>\n</html>\n';
await writeFile('index.html.tmp', html);
await rename('index.html.tmp', 'index.html');
console.log(`Built offline index.html (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB)`);

// ---------- web build (dist/) ----------
// The same game as files for hosting: a small index.html, game.js, models as glTF JSON (geometry in one data URI)
// with their textures as JPEG files beside them, and the sounds as MP3 files. Hosts that review or serve files by type
// (the artifact viewer serves no .glb) can take every one of these. The game finds them through window.__ffFiles.
function splitGLB(glb, name) {
  const jsonLength = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  const binLength = glb.readUInt32LE(20 + jsonLength);
  const bin = glb.subarray(28 + jsonLength, 28 + jsonLength + binLength);
  const imageViews = new Set((gltf.images ?? []).map(image => image.bufferView).filter(view => view != null));
  const files = (gltf.images ?? []).map((image, k) => {
    const view = gltf.bufferViews[image.bufferView], start = view.byteOffset ?? 0;
    const file = `${name}-${k}.${image.mimeType === 'image/png' ? 'png' : 'jpg'}`;
    delete image.bufferView; delete image.mimeType; image.uri = file;
    return [file, bin.subarray(start, start + view.byteLength)];
  });
  // repack the buffer without the image bytes, 4-byte aligned, and renumber the views that remain
  const parts = [], views = [], renumber = new Map();
  let offset = 0;
  gltf.bufferViews.forEach((view, i) => {
    if (imageViews.has(i)) return;
    const pad = (4 - offset % 4) % 4;
    if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
    const start = view.byteOffset ?? 0;
    parts.push(bin.subarray(start, start + view.byteLength));
    renumber.set(i, views.length);
    views.push({ ...view, buffer: 0, byteOffset: offset });
    offset += view.byteLength;
  });
  gltf.bufferViews = views;
  for (const accessor of gltf.accessors ?? []) {
    if (accessor.bufferView != null) accessor.bufferView = renumber.get(accessor.bufferView);
    if (accessor.sparse) { accessor.sparse.indices.bufferView = renumber.get(accessor.sparse.indices.bufferView); accessor.sparse.values.bufferView = renumber.get(accessor.sparse.values.bufferView); }
  }
  const packed = Buffer.concat(parts);
  gltf.buffers = [{ byteLength: packed.length, uri: 'data:application/octet-stream;base64,' + packed.toString('base64') }];
  return [[`${name}.json`, Buffer.from(JSON.stringify(gltf))], ...files];
}
const models = [['meshy-rider-glb', 'rider'], ['meshy-medic-glb', 'medic'], ['meshy-patient-glb', 'patient'], ['meshy-guard-glb', 'guard'], ['meshy-attendant-glb', 'attendant'],
  ...['a', 'b', 'c', 'd', 'e'].map(k => [`meshy-fan-${k}-glb`, `fan-${k}`])];
await rm('dist', { recursive: true, force: true });
await mkdir('dist/models', { recursive: true });
await mkdir('dist/sfx', { recursive: true });
const shipped = { models: {}, sfx: sfxFiles.map(file => file.slice(0, -4)) };
for (const [id, name] of models) {
  let glb;
  try { glb = await readFile(`assets/${name}.glb`); } catch { continue; }
  for (const [file, bytes] of splitGLB(glb, name)) await writeFile(`dist/models/${file}`, bytes);
  shipped.models[id] = `models/${name}.json`;
}
for (const file of sfxFiles) await writeFile(`dist/sfx/${file}`, await readFile('assets/sfx/' + file));
const moduleTag = '<script type="module">';
if (!head.trimEnd().endsWith(moduleTag)) throw new Error('src/00-head.html should end with the module script tag');
const webHTML = head.trimEnd().slice(0, -moduleTag.length).replace('<!-- RIDER_ASSET -->', `<script>window.__ffFiles = ${JSON.stringify(shipped)};</script>`)
  + '<script type="module" src="game.js"></script>\n<!--\n' + notices.join('\n\n') + '\n-->\n</body>\n</html>\n';
await writeFile('dist/index.html', webHTML);
await writeFile('dist/game.js', result.outputFiles[0].text);
console.log(`Built web dist/ (index.html ${(Buffer.byteLength(webHTML) / 1024).toFixed(0)} KB, game.js ${(result.outputFiles[0].text.length / 1024 / 1024).toFixed(1)} MB, ${Object.keys(shipped.models).length} models, ${shipped.sfx.length} sounds)`);
