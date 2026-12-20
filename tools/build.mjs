import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const { homepage, version } = JSON.parse(await readFile('package.json', 'utf8'));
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
// The same small cutouts are available immediately offline and online.
const portraits = {};
for (const file of (await readdir('assets/portraits')).sort()) {
  if (file.endsWith('.webp')) portraits[file.slice(0, -5)] = 'data:image/webp;base64,' + (await readFile('assets/portraits/' + file)).toString('base64');
}
const source = bootPrelude + 'const riderPortraits = ' + JSON.stringify(portraits) + ';\n' + texts.map((text, i) => {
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
const roster = JSON.parse(await readFile('src/tripo-riders.json', 'utf8'));
const riderOptions = Object.entries(roster).map(([id, info]) => `<option value="${id}">${info.name}</option>`).join('');
const tripoModels = Object.keys(roster).map(id => [`tripo-${id}-glb`, id]);
const head = (await readFile('src/00-head.html', 'utf8')).replace('/* OFFLINE_FONTS */', fontCSS)
  .replace('/* RIDER_CSS */', await readFile('src/roster.css', 'utf8'))
  .replace('/* POLISH_CSS */', (await Promise.all(['polish','setups','perfect'].map(name => readFile('src/' + name + '.css','utf8')))).join('\n'))
  .replace('<!-- TRIPO_RIDERS -->', riderOptions);
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const rider = (await readFile('assets/rider.glb')).toString('base64');
const medic = (await readFile('assets/medic.glb')).toString('base64');
const tripoTags = (await Promise.all(tripoModels.map(async ([id, file]) =>
  `<script type="application/octet-stream" id="${id}">${(await readFile('assets/' + file + '.glb')).toString('base64')}</script>`))).join('\n');
const patient = (await readFile('assets/patient.glb')).toString('base64');
// the security guard is optional: without his asset the game simply leaves him out
const optional = (file, id) => readFile(file).then(b => `\n<script type="application/octet-stream" id="${id}">${b.toString('base64')}</script>`, () => '');
const guard = await optional('assets/guard.glb', 'meshy-guard-glb');
// so is the car wash attendant
const attendant = await optional('assets/attendant.glb', 'meshy-attendant-glb');
// and the Wardrobe's two showpieces: without them the game uses their code-built stand-ins
const showpieces = (await optional('assets/crown.glb', 'meshy-crown-glb')) + (await optional('assets/rocket-pack.glb', 'meshy-rocket-glb'));
// fans whose asset is missing are left out; the game loads the ones that are there
const fans = (await Promise.all(['a', 'b', 'c', 'd', 'e'].map(async k => { try { return `<script type="application/octet-stream" id="meshy-fan-${k}-glb">${(await readFile(`assets/fan-${k}.glb`)).toString('base64')}</script>`; } catch { return ''; } }))).filter(Boolean);
// sound effect samples (assets/sfx/*.mp3) ride along as one JSON block of base64 strings
const sfxFiles = (await readdir('assets/sfx')).filter(file => file.endsWith('.mp3')).sort();
const sfx = Object.fromEntries(await Promise.all(sfxFiles.map(async file => [file.slice(0, -4), (await readFile('assets/sfx/' + file)).toString('base64')])));
// recorded banter reads (assets/voice/<banterKey>.mp3): one inert block per clip, so the page decodes only the line it shows
const voiceFiles = (await readdir('assets/voice').catch(() => [])).filter(file => /^[0-9a-f]{8}\.mp3$/.test(file)).sort();
const voiceTags = (await Promise.all(voiceFiles.map(async file => `<script type="application/octet-stream" id="vo-${file.slice(0, 8)}">${(await readFile('assets/voice/' + file)).toString('base64')}</script>`))).join('\n');
const html = head.replace('<!-- RIDER_ASSET -->', `<script type="application/octet-stream" id="meshy-rider-glb">${rider}</script>\n<script type="application/octet-stream" id="meshy-medic-glb">${medic}</script>\n<script type="application/octet-stream" id="meshy-patient-glb">${patient}</script>\n${tripoTags}${guard}${attendant}${showpieces}\n${fans.join('\n')}\n<script type="application/json" id="sfx-data">${JSON.stringify(sfx)}</script>\n${voiceTags}`) + script + '\n</script>\n<!--\n' + notices.join('\n\n') + '\n-->\n</body>\n</html>\n';
await writeFile('index.html.tmp', html);
await rename('index.html.tmp', 'index.html');
console.log(`Built offline index.html (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB)`);

// ---------- web build (dist/) ----------
// The same game as files for hosting: a small index.html, game.js, models as glTF JSON (geometry in one data URI)
// with their textures as JPEG files beside them, and the sounds as MP3 files. Hosts that review or serve files by type
// (the artifact viewer serves no .glb) can take every one of these. The game finds them through window.__ffFiles.
// Smaller vertex data for the web build, in the standard KHR_mesh_quantization form three.js reads natively:
// normals, tangents and 0..1 texture coordinates as 16-bit values, and 16-bit indices on meshes under 65k vertices.
// Positions and skin weights stay float: a skinned mesh ignores its node scale, and rounded weights opened hairline
// cracks along a few seams once the characters animate (checked by rendering original and packed models). Returns new views as { data, target, byteStride } for splitGLB to pack.
function quantize(gltf, bin) {
  const added = [], done = new Map();
  const read = index => {
    const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
    const bytes = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[accessor.componentType];
    const stride = view.byteStride ?? size * bytes, base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const out = new Float64Array(accessor.count * size);
    for (let i = 0; i < accessor.count; i++) for (let c = 0; c < size; c++) {
      const at = base + i * stride + c * bytes;
      out[i * size + c] = accessor.componentType === 5126 ? bin.readFloatLE(at) : accessor.componentType === 5125 ? bin.readUInt32LE(at) : accessor.componentType === 5123 ? bin.readUInt16LE(at) : bin.readUInt8(at);
    }
    return { accessor, size, values: out };
  };
  const replace = (index, componentType, normalized, data, target, byteStride) => {
    const accessor = gltf.accessors[index];
    added.push({ data, target, byteStride });
    Object.assign(accessor, { bufferView: -added.length, componentType, byteOffset: 0 });
    if (normalized) accessor.normalized = true;
    delete accessor.min; delete accessor.max;
  };
  const convert = (name, index) => {
    if (index == null || done.has(index)) return;
    done.set(index, true);
    const accessor = gltf.accessors[index];
    if (accessor.sparse || accessor.bufferView == null) return;
    // an attribute that is already quantized (a model shrunk with gltf-transform) is left as it is
    if (name !== 'indices' && accessor.componentType !== 5126) return;
    const { size, values } = read(index), n = accessor.count;
    if (name === 'indices') {
      if (accessor.componentType !== 5125 || values.some(v => v > 65535)) return;
      const data = Buffer.alloc(n * 2); values.forEach((v, i) => data.writeUInt16LE(v, i * 2));
      return replace(index, 5123, false, data, 34963);
    }
    if (accessor.componentType !== 5126) return;
    if ((name === 'NORMAL' && size === 3) || (name === 'TANGENT' && size === 4)) {
      const data = Buffer.alloc(n * 8);   // a vertex attribute element must fill whole 4-byte words, so normals get a pad
      for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, values[i * size + c])) * 32767), i * 8 + c * 2);
      return replace(index, 5122, true, data, 34962, size === 3 ? 8 : undefined);
    }
    if (name.startsWith('TEXCOORD_') && size === 2 && values.every(v => v >= 0 && v <= 1)) {
      const data = Buffer.alloc(n * 4); values.forEach((v, i) => data.writeUInt16LE(Math.round(v * 65535), i * 2));
      return replace(index, 5123, true, data, 34962);
    }
  };
  for (const mesh of gltf.meshes ?? []) for (const primitive of mesh.primitives) {
    if (primitive.targets) continue;   // morph targets need matching types: leave such meshes alone
    for (const [name, index] of Object.entries(primitive.attributes)) convert(name, index);
    convert('indices', primitive.indices);
  }
  if (added.length) {
    gltf.extensionsUsed = [...new Set([...(gltf.extensionsUsed ?? []), 'KHR_mesh_quantization'])];
    gltf.extensionsRequired = [...new Set([...(gltf.extensionsRequired ?? []), 'KHR_mesh_quantization'])];
  }
  return added;
}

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
  // new, smaller views get negative numbers until they are packed below
  const added = quantize(gltf, bin);
  const referenced = new Set();
  for (const accessor of gltf.accessors ?? []) {
    if (accessor.bufferView != null) referenced.add(accessor.bufferView);
    if (accessor.sparse) { referenced.add(accessor.sparse.indices.bufferView); referenced.add(accessor.sparse.values.bufferView); }
  }
  // repack the buffer without the image bytes or views nothing uses any more, 4-byte aligned, and renumber
  const parts = [], views = [], renumber = new Map();
  let offset = 0;
  const pack = (key, data, view) => {
    const pad = (4 - offset % 4) % 4;
    if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
    parts.push(data);
    renumber.set(key, views.length);
    views.push({ ...view, buffer: 0, byteOffset: offset, byteLength: data.length });
    offset += data.length;
  };
  // A buffer that opens with an index list (0, 1, 2, ...) begins 00 00 01 00, the magic number of an .ico image,
  // and the artifact host's review cannot pass it. Such a model leads with its first vertex view instead.
  const order = gltf.bufferViews.map((_, i) => i).filter(i => !imageViews.has(i) && referenced.has(i));
  const isIndex = i => gltf.bufferViews[i].target === 34963;
  if (order.length && isIndex(order[0])) {
    const first = order.findIndex(i => !isIndex(i));
    if (first > 0) order.unshift(...order.splice(first, 1));
  }
  for (const i of order) {
    const view = gltf.bufferViews[i], start = view.byteOffset ?? 0;
    pack(i, bin.subarray(start, start + view.byteLength), view);
  }
  added.forEach(({ data, target, byteStride }, k) => pack(-(k + 1), data, { target, ...(byteStride ? { byteStride } : {}) }));
  gltf.bufferViews = views;
  for (const accessor of gltf.accessors ?? []) {
    if (accessor.bufferView != null) accessor.bufferView = renumber.get(accessor.bufferView);
    if (accessor.sparse) { accessor.sparse.indices.bufferView = renumber.get(accessor.sparse.indices.bufferView); accessor.sparse.values.bufferView = renumber.get(accessor.sparse.values.bufferView); }
  }
  const packed = Buffer.concat(parts);
  gltf.buffers = [{ byteLength: packed.length, uri: 'data:application/octet-stream;base64,' + packed.toString('base64') }];
  return [[`${name}.json`, Buffer.from(JSON.stringify(gltf))], ...files];
}
const models = [['meshy-rider-glb', 'rider'], ['meshy-medic-glb', 'medic'], ['meshy-patient-glb', 'patient'], ...tripoModels, ['meshy-guard-glb', 'guard'], ['meshy-attendant-glb', 'attendant'], ['meshy-crown-glb', 'crown'], ['meshy-rocket-glb', 'rocket-pack'],
  ...['a', 'b', 'c', 'd', 'e'].map(k => [`meshy-fan-${k}-glb`, `fan-${k}`])];
await rm('dist', { recursive: true, force: true });
await mkdir('dist/models', { recursive: true });
await mkdir('dist/sfx', { recursive: true });
await mkdir('dist/voice', { recursive: true });
let riderTextures = [];
const shipped = { rapier: 'rapier.wasm', models: {}, sfx: sfxFiles.map(file => file.slice(0, -4)), voice: voiceFiles.map(file => file.slice(0, 8)) };
for (const [id, name] of models) {
  let glb;
  try { glb = await readFile(`assets/${name}.glb`); } catch { continue; }
  const parts = splitGLB(glb, name);
  for (const [file, bytes] of parts) await writeFile(`dist/models/${file}`, bytes);
  shipped.models[id] = `models/${name}.json`;
  if (id === 'meshy-rider-glb') riderTextures = parts.slice(1).map(([file]) => `models/${file}`);
}
// Rider portraits: the offline build keeps them inside the script; the web build serves them as image files, so the
// first download is smaller and the lineup's other portraits load only when it opens.
await mkdir('dist/portraits', { recursive: true });
for (const id of Object.keys(portraits)) await writeFile(`dist/portraits/${id}.webp`, await readFile(`assets/portraits/${id}.webp`));
for (const file of sfxFiles) await writeFile(`dist/sfx/${file}`, await readFile('assets/sfx/' + file));
for (const file of voiceFiles) await writeFile(`dist/voice/${file}`, await readFile('assets/voice/' + file));
const moduleTag = '<script type="module">';
if (!head.includes(`<meta name="application-version" content="${version}">`)) throw new Error('Match the application version to package.json');
if (!head.trimEnd().endsWith(moduleTag)) throw new Error('src/00-head.html should end with the module script tag');
// Start every file the title screen needs at once: otherwise the physics engine only starts downloading after
// game.js has arrived and run, and the rider's model after that.
const gameURL = `game.js?v=${version}`;
const preload = [`<link rel="modulepreload" href="${gameURL}">`, `<link rel="preload" href="${shipped.rapier}" as="fetch" crossorigin>`,
  ...(shipped.models['meshy-rider-glb'] ? [`<link rel="preload" href="${shipped.models['meshy-rider-glb']}" as="fetch" crossorigin>`] : []),
  // The rider's texture too: the model loader only asks for it after the script has run, and the title waits for it.
  // GLTFLoader fetches textures the same way (fetch, same-origin credentials), so the preloaded copy is reused.
  ...riderTextures.map(file => `<link rel="preload" href="${file}" as="fetch" crossorigin>`)].join('\n');
if (!/<meta charset="utf-8">/i.test(head)) throw new Error('src/00-head.html has no <meta charset="utf-8"> to put the web build preloads after');
const webHTML = head.trimEnd().slice(0, -moduleTag.length).replace(/<meta charset="utf-8">/i, m => m + '\n' + preload + `\n<link rel="canonical" href="${homepage}">`).replace('<!-- RIDER_ASSET -->', `<script>window.__ffFiles = ${JSON.stringify(shipped)};</script>`)
  + `<script type="module" src="${gameURL}"></script>\n<!--\n` + notices.join('\n\n') + '\n-->\n</body>\n</html>\n';
await writeFile('dist/index.html', webHTML);
// Rapier ships its WebAssembly as base64 text inside the bundle; the web build fetches the real binary instead
// (a third smaller, and the browser can compile it while it downloads).
const rapierCall = /module_or_path:([\w$]+)\.toByteArray\("([A-Za-z0-9+/=]{100000,})"\)(\.buffer)?/;
const rapierMatch = result.outputFiles[0].text.match(rapierCall);
if (!rapierMatch) throw new Error('Rapier wasm not found in the bundle: update the pattern in tools/build.mjs');
await writeFile('dist/rapier.wasm', Buffer.from(rapierMatch[2], 'base64'));
let webGame = result.outputFiles[0].text.replace(rapierCall, 'module_or_path:globalThis.__ffFiles.rapier');
for (const [id, uri] of Object.entries(portraits)) {
  if (!webGame.includes(uri)) throw new Error(`Rider portrait ${id} not found in the bundle: update the portrait step in tools/build.mjs`);
  webGame = webGame.split(uri).join(`portraits/${id}.webp`);
}
await writeFile('dist/game.js', webGame);
console.log(`Built web dist/ (index.html ${(Buffer.byteLength(webHTML) / 1024).toFixed(0)} KB, game.js ${(webGame.length / 1024 / 1024).toFixed(1)} MB, rapier.wasm ${(rapierMatch[2].length * 3 / 4 / 1024 / 1024).toFixed(1)} MB, ${Object.keys(shipped.models).length} models, ${shipped.sfx.length} sounds, ${shipped.voice.length} voice lines)`);
