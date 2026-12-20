import assert from 'node:assert/strict';
import test from 'node:test';
import { sequenceWebKitShaders } from '../../src/modules/webkit-shaders.mjs';

test('Safari waits for shader translation before submitting the next shader on this context', () => {
  const events = [];
  class Context {
    COMPILE_STATUS = 0x8B81;
    compileShader(shader) { assert.equal(this, gl); events.push(['compile', shader]); }
    getShaderParameter(shader, name) {
      assert.equal(this, gl);
      assert.equal(name, this.COMPILE_STATUS);
      events.push(['status', shader]);
      return true;
    }
  }
  const gl = new Context(), other = new Context(), untouched = other.compileShader;
  sequenceWebKitShaders(gl, 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15');
  gl.compileShader('vertex');
  gl.compileShader('fragment');
  assert.deepEqual(events, [['compile','vertex'], ['status','vertex'], ['compile','fragment'], ['status','fragment']]);
  assert.equal(other.compileShader, untouched);
});

test('Chrome, Chromium and Firefox keep the original shader compiler', () => {
  for (const ua of ['AppleWebKit/537.36 Chrome/148.0 Safari/537.36', 'AppleWebKit/537.36 Chromium/145.0 Safari/537.36', 'Gecko/20100101 Firefox/143.0']) {
    const gl = { compileShader() {} }, original = gl.compileShader;
    sequenceWebKitShaders(gl, ua);
    assert.equal(gl.compileShader, original);
  }
});
