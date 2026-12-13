"""Headless EGL/GLES 3 regression check. From the project root run
node tools/tests/rider-program.mjs | python3 tools/tests/rider-render.py
Set FF_SHOTS to an output directory to retain the rendered frames.
"""
from ctypes import *
import sys, os
from pathlib import Path
folder = Path(os.environ['FF_SHOTS']) if os.environ.get('FF_SHOTS') else None
if folder:
    folder.mkdir(parents=True, exist_ok=True)
lib = CDLL('libEGL.so.1')
gl = CDLL('libGLESv2.so.2')

def proc(lib, name, result, *args):
    f = getattr(lib, name)
    f.restype = result
    f.argtypes = args
    return f
I = c_int
P = c_void_p
get = proc(lib, 'eglGetPlatformDisplay', P, I, P, P)
d = get(0x31dd, None, None)
assert d and proc(lib, 'eglInitialize', I, P, P, P)(d, None, None)
attrib = (I * 13)(0x3033, 1, 0x3040, 64, 0x3025, 24, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3038)
cfg = P()
n = I()
assert proc(lib, 'eglChooseConfig', I, P, P, P, I, P)(d, attrib, byref(cfg), 1, byref(n)) and n.value
ctx = proc(lib, 'eglCreateContext', P, P, P, P, P)(d, cfg, None, (I * 3)(0x3098, 3, 0x3038))
size = 400
surface = proc(lib, 'eglCreatePbufferSurface', P, P, P, P)(d, cfg, (I * 5)(0x3057, size, 0x3056, size, 0x3038))
assert ctx and surface and proc(lib, 'eglMakeCurrent', I, P, P, P, P)(d, surface, surface, ctx)


# Compile both stages and surface the GLSL log on failure.
def shader(stage, src):
    s = proc(gl, 'glCreateShader', I, I)(stage)
    source = c_char_p(src.encode('utf-8'))
    proc(gl, 'glShaderSource', None, I, I, P, P)(s, 1, byref(source), None)
    gl.glCompileShader(s)
    log = create_string_buffer(4096)
    gl.glGetShaderInfoLog(s, 4096, None, log)
    log.value and print(log.value)
    valid = I()
    gl.glGetShaderiv(s, 0x8b81, byref(valid))
    assert valid.value
    return s
import json
models = json.load(sys.stdin)
assert [s['features'][-1] for s in models] == [0, 1]
for src in models:
    vert = shader(0x8b31, src['vertex'])
    frag = shader(0x8b30, src['fragment'])
    prog = gl.glCreateProgram()
    gl.glAttachShader(prog, vert)
    gl.glAttachShader(prog, frag)
    gl.glLinkProgram(prog)
    log = create_string_buffer(4096)
    gl.glGetProgramInfoLog(prog, 4096, None, log)
    log.value and print(log.value)
    ok = I()
    gl.glGetProgramiv(prog, 0x8b82, byref(ok))
    assert ok.value
    print('linked', src['features'])
    import numpy as np, base64
    from PIL import Image
    name = 'patient' if src['features'][-1] else 'rider'
    j = json.load(open('dist/models/' + name + '.json'))
    buf = base64.b64decode(j['buffers'][0]['uri'].split(',')[1])
    primitive = j['meshes'][0]['primitives'][0]
    gl.glUseProgram(prog)
    gl.glViewport(0, 0, size, size)
    gl.glEnable(0xb71)
    gl.glClearColor(*map(c_float, (0.05, 0.12, 0.18, 1)))
    gl.glClear(0x4100)

    def uniform(s):
        return gl.glGetUniformLocation(prog, s.encode())

    def u(s, *args):
        getattr(gl, 'glUniform%df' % len(args))(uniform(s), *map(c_float, args))

    def matrix(s, data):
        a = np.array(data, dtype=np.float32).T.copy()
        getattr(gl, 'glUniformMatrix%dfv' % len(a))(uniform(s), 1, 0, P(a.ctypes.data))
    for s in ['bindMatrix', 'bindMatrixInverse', 'modelMatrix']:
        matrix(s, np.eye(4))
    for s in ['mapTransform', 'normalMatrix']:
        matrix(s, np.eye(3))
    mat = np.eye(4)
    mat[1, 3] = -1.505
    mat[2, 3] = -3
    for s in ['viewMatrix', 'modelViewMatrix']:
        matrix(s, mat)
    proj = np.diag([3.6, 3.6, -0.2, 1])
    proj[2, 3] = -0.6
    matrix('projectionMatrix', proj)
    u('diffuse', 1, 1, 1)
    u('opacity', 1)
    u('roughness', j['materials'][0]['pbrMetallicRoughness']['roughnessFactor'])
    u('metalness', 0)
    u('ffFeatures', *src['features'])
    u('lookSun', 1, 0.8, 0.6)
    u('ambientLightColor', 1.1, 1.1, 1.1)
    u('directionalLights[0].direction', 0.3, 0.6, 0.74)
    u('directionalLights[0].color', 2.2, 2.0, 1.8)
    u('hemisphereLights[0].direction', 0, 1, 0)
    u('hemisphereLights[0].skyColor', 0.54, 0.64, 0.82)
    u('hemisphereLights[0].groundColor', 0.4, 0.37, 0.36)

    # Upload the shipped base color and an identity skeleton for bind pose.
    def texture(s, unit, w, h, fmt, kind, raw, filter):
        t = I()
        gl.glGenTextures(1, byref(t))
        gl.glActiveTexture(0x84c0 + unit)
        gl.glBindTexture(3553, t)
        gl.glTexParameteri(3553, 0x2801, filter)
        gl.glTexParameteri(3553, 0x2800, filter)
        gl.glTexImage2D(3553, 0, fmt, w, h, 0, 6408, kind, raw)
        gl.glUniform1i(uniform(s), unit)
    image = Image.open('dist/models/' + name + '-0.jpg').convert('RGBA')
    texture('map', 0, *image.size, 0x8c43, 5121, image.tobytes(), 9729)
    texture('boneTexture', 1, 16, 16, 0x8814, 5126, np.eye(4, dtype=np.float32).tobytes() * 64, 9728)

    # Buffer layouts are read directly from the two shipped glTF models.
    def vbo(ix, target):
        a = j['accessors'][ix]
        v = j['bufferViews'][a['bufferView']]
        start = v.get('byteOffset', 0)
        b = I()
        gl.glGenBuffers(1, byref(b))
        gl.glBindBuffer(target, b)
        gl.glBufferData(target, v['byteLength'], buf[start:start + v['byteLength']], 35044)
        return (a, v)
    for s, k in [('position', 'POSITION'), ('normal', 'NORMAL'), ('uv', 'TEXCOORD_0'), ('skinIndex', 'JOINTS_0'), ('skinWeight', 'WEIGHTS_0')]:
        loc = gl.glGetAttribLocation(prog, s.encode())
        assert loc >= 0
        a, v = vbo(primitive['attributes'][k], 34962)
        gl.glVertexAttribPointer(loc, int(a['type'][-1]), a['componentType'], int(a.get('normalized', False)), v.get('byteStride', 0), P(a.get('byteOffset', 0)))
        gl.glEnableVertexAttribArray(loc)
    gl.glVertexAttrib4f(gl.glGetAttribLocation(prog, b'wear'), *map(c_float, [0] * 4))
    a, v = vbo(primitive['indices'], 34963)
    gl.glDrawElements(4, a['count'], a['componentType'], P(0))
    pixels = np.zeros((size, size, 4), dtype=np.uint8)
    gl.glReadPixels(0, 0, size, size, 6408, 5121, P(pixels.ctypes.data))
    assert gl.glGetError() == 0
    print(name, 'face RGB', pixels[160:240, 170:230, :3].mean((0, 1)))
    if folder:
        Image.fromarray(pixels[::-1]).save(folder / (name + '.png'))
    assert pixels[160:240, 170:230, :3].mean() > 55
