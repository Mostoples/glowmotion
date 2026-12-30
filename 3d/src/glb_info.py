"""glb_info.py file.glb ...: node/material/emission table (plain JSON chunk reader)"""
import sys, json, struct, os
for p in sys.argv[1:]:
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); print(os.path.basename(p), len(b), 'nodes', [x.get('name') for x in j['nodes']][:40], j.get('extensionsUsed'))
    for m in j.get('materials', []): e = m.get('extensions', {}); print('  ', m['name'], '| base', [round(c, 3) for c in m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1])][:3], 'tex' if 'baseColorTexture' in m.get('pbrMetallicRoughness', {}) else '', '| emissive', [round(c, 3) for c in m.get('emissiveFactor', [0, 0, 0])], 'tex' if 'emissiveTexture' in m else '', e.get('KHR_materials_emissive_strength', ''))
