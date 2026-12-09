import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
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
