const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

function streamTimings(file) {
  const probe = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_frames', '-show_streams', '-show_entries',
    'stream=index,codec_type,codec_name,width,height:frame=stream_index,best_effort_timestamp_time,pkt_duration_time,duration_time',
    '-of', 'json', file,
  ], { encoding: 'utf8' }));
  return probe.streams.map(stream => {
    const frames = probe.frames.filter(f => f.stream_index === stream.index && Number.isFinite(Number(f.best_effort_timestamp_time)));
    assert.ok(frames.length > 1, stream.codec_type + ' should decode multiple frames');
    const end = Math.max(...frames.map(f => Number(f.best_effort_timestamp_time) + (Number(f.duration_time || f.pkt_duration_time) || 0)));
    return { ...stream, end };
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
  ] });
  try {
    const context = await browser.newContext({ viewport: { width: 640, height: 360 }, acceptDownloads: true });
    const page = await context.newPage(), errors = [], downloads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('download', d => downloads.push(d));
    await page.addInitScript(() => {
      if (location.protocol === 'http:' || location.protocol === 'file:') {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic' }));
      }
    });
    await page.goto(process.env.FF_TEST_URL || pathToFileURL(resolve(__dirname, '../../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => {
      document.getElementById('startbtn').click();
      FF.key('Space'); FF.advance(0.05, 60, false); FF.G.charge = 0.9; FF.key('Space', 'keyup');
      for (let i = 0; i < 1800 && FF.G.state !== 'report'; i++) {
        FF.advance(1 / 60, 60, false);
        if (FF.G.state === 'rolling' && !document.getElementById('huckCue').hidden && !document.getElementById('huckCue').classList.contains('bail-soon')) {
          FF.key('Space'); FF.key('Space', 'keyup');
        }
      }
      document.getElementById('replaybtn').click();
      document.getElementById('replay-highlight').click();
    });
    const range = await page.locator('#replay-time').evaluate(el => Number(el.max) - Number(el.min));
    assert.ok(range > 1 && range <= 4.701, 'highlight window');
    // Leaving during preparation must release its controls and suppress its download.
    await page.evaluate(() => {
      document.getElementById('replay-clip').click();
      document.getElementById('replay-back').click();
      document.getElementById('replaybtn').click();
      document.getElementById('replay-highlight').click();
    });
    assert.equal(await page.evaluate(() => FF.Replay.recording), false);
    assert.equal(await page.locator('#replay-speed').isEnabled(), true);
    // Half-speed export exercises the replay clock independently of the capped simulation clock.
    await page.selectOption('#replay-speed', '0.5');
    const expected = range * 2;
    await page.evaluate(() => {
      // Observe owned capture tracks even when MediaRecorder construction fails.
      window.captureTracks = [];
      const capture = HTMLCanvasElement.prototype.captureStream;
      HTMLCanvasElement.prototype.captureStream = function (...args) {
        const stream = capture.apply(this, args);
        captureTracks.push(...stream.getVideoTracks());
        return stream;
      };
    });
    await page.locator('#replay-clip').evaluate(el => el.click());
    await page.waitForFunction(() => !FF.Replay.recording, null, { timeout: 300000 });
    const status = await page.locator('#replay-mode').textContent();
    assert.match(status, /Clip saved/);
    const d = downloads[0] || await page.waitForEvent('download', { timeout: 10000 });
    const file = 'clip.' + d.suggestedFilename().split('.').pop();
    await d.saveAs(file);
    const streams = streamTimings(file);
    const video = streams.find(s => s.codec_type === 'video'), audio = streams.find(s => s.codec_type === 'audio');
    assert.ok(video && audio, 'expected video and game audio');
    assert.ok(video.width > 0 && video.width <= 1280);
    for (const s of [video, audio]) assert.ok(Math.abs(s.end - expected) <= 0.5,
      `${s.codec_type} ends at ${s.end}s for a ${expected}s selection`);
    assert.ok(Math.abs(video.end - audio.end) <= 0.5, 'audio/video end times');
    const tracksReleased = () => page.evaluate(() =>
      captureTracks.every(t => t.readyState === 'ended') && FF.AU.streamTap().getAudioTracks()[0].readyState === 'live');
    assert.ok(await tracksReleased());
    assert.equal(downloads.length, 1);

    await page.selectOption('#replay-speed', '1');
    await page.selectOption('#replay-format', 'portrait');
    await page.locator('#replay-clip').evaluate(el => el.click());
    // Schedule Stop from the actual recording clock. Two Playwright
    // round trips can consume a short highlight on a busy WebGL worker.
    const partialDownload = page.waitForEvent('download', { timeout: 180000 });
    await page.waitForFunction(() => {
      const button = document.getElementById('replay-clip');
      if (button.textContent !== 'Stop & save') return false;
      const [elapsed, duration] = document.getElementById('replay-clock').textContent.split('/').map(parseFloat);
      if (!(duration > 1 && elapsed >= duration / 2)) return false;
      button.click();
      button.click(); // Repeat gesture while the recorder finalizes.
      return true;
    }, null, { timeout: 180000, polling: 25 });
    const partial = await partialDownload;
    const portraitFile = 'portrait.' + partial.suggestedFilename().split('.').pop();
    await partial.saveAs(portraitFile);
    const partialStreams = streamTimings(portraitFile);
    const portrait = partialStreams.find(s => s.codec_type === 'video');
    assert.ok(partialStreams.some(s => s.codec_type === 'audio'), 'portrait clip contains game audio');
    assert.deepEqual([portrait.width, portrait.height], [720, 1280]);
    await page.selectOption('#replay-format', 'view');
    assert.ok(partialStreams.every(s => s.end > 0.5 && s.end < range - 0.1), `Stop & save for a ${range}s selection produced ${partialStreams.map(s => s.codec_type + '=' + s.end).join(', ')}`);
    assert.ok(await tracksReleased());

    await page.evaluate(() => {
      window.nativeRecorder = window.MediaRecorder;
      window.MediaRecorder = class extends nativeRecorder {
        constructor() { throw new Error('Recorder construction fixture'); }
      };
      document.getElementById('replay-clip').click();
    });
    await page.waitForFunction(() => !FF.Replay.recording, null, { timeout: 180000 });
    assert.match(await page.locator('#replay-mode').textContent(), /construction fixture/);
    assert.equal(await page.evaluate(() => captureTracks.length), 3);
    assert.ok(await tracksReleased());
    await page.evaluate(() => {
      window.MediaRecorder = class extends nativeRecorder { static isTypeSupported() { return false; } };
      document.getElementById('replay-clip').click();
      window.MediaRecorder = nativeRecorder;
    });
    assert.match(await page.locator('#replay-mode').textContent(), /not supported/);
    assert.equal(await page.evaluate(() => captureTracks.length), 3);
    assert.equal(downloads.length, 2);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ file, expected, videoEnd: video.end, audioEnd: audio.end, codecs: [video.codec_name, audio.codec_name], portraitFile, portraitSize: [portrait.width, portrait.height], partialEnds: partialStreams.map(s => s.end) }));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
