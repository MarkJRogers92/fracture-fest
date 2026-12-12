# Replace one embedded image in a .glb and repack its binary chunk (1.56: the rider texture).
# usage: python3 tools/replace-glb-image.py in.glb image_index new.jpg out.glb
# The 1.56 rider texture: convert rider-0.jpg -strip -filter Lanczos -resize 1024x1024 -sampling-factor 4:2:0 -quality 90 -interlace JPEG new.jpg
import json, struct, sys
src, idx, img, dst = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
b = open(src, 'rb').read()
jl = struct.unpack_from('<I', b, 12)[0]; g = json.loads(b[20:20 + jl])
bl = struct.unpack_from('<I', b, 20 + jl)[0]; binc = b[28 + jl:28 + jl + bl]
target = g['images'][idx]['bufferView']; new = open(img, 'rb').read()
out = bytearray()
for i, v in enumerate(g['bufferViews']):
    data = new if i == target else binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    out += b'\0' * ((-len(out)) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(data); out += data
out += b'\0' * ((-len(out)) % 4); g['buffers'][0]['byteLength'] = len(out)
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
glb = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(out)) + b'BIN\0' + bytes(out)
open(dst, 'wb').write(glb); print(dst, len(glb))
