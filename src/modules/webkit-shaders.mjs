// On Apple WebKit, overlapping shader translations can terminate the Metal
// graphics process. Wait for each new shader on this context only. Three
// still owns error handling, program reuse and all graphics settings.
export function sequenceWebKitShaders(gl, userAgent) {
  if (!/AppleWebKit\//.test(userAgent) || /\b(?:Chrome|Chromium)\//.test(userAgent)) return;
  const compile = gl.compileShader;
  gl.compileShader = function (shader) {
    compile.call(this, shader);
    this.getShaderParameter(shader, this.COMPILE_STATUS);
  };
}
