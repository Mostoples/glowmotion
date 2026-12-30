"""Bakes 3d/export/glimo.glb into web/run/assets/glimo.mesh (one mesh, material and part ids per vertex). python web/run/tests/make_glimo.py"""
import json, pathlib, struct, numpy as np
R = pathlib.Path(__file__).resolve().parents[3]; d = (R / "3d/export/glimo.glb").read_bytes(); n = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + n]); B = 28 + n
def acc(i):
    a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]; k = {"SCALAR": 1, "VEC3": 3, "VEC2": 2, "VEC4": 4}[a["type"]]; return np.frombuffer(d, t, a["count"] * k, B + v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
MAT = {"glimo_skin": 0, "glimo_face": 1, "glimo_eyes": 2, "glint": 3, "cheeks": 4, "smile": 5, "ant_glow": 6, "glimo_tummy": 7, "wing": 8, "tube": 9, "chrome": 10, "cyan_glow": 11, "shell_grey": 12, "rubber": 13}
P, N, M, I = [], [], [], []; off = 0
for x in j["nodes"]:
    if "mesh" not in x: continue
    part = {"wing_left": 1, "wing_right": 2}.get(x["name"], 0); t = np.array(x.get("translation", [0, 0, 0]))
    for p in j["meshes"][x["mesh"]]["primitives"]:
        m = MAT[j["materials"][p["material"]]["name"]]; v = acc(p["attributes"]["POSITION"]) + t; nn = acc(p["attributes"]["NORMAL"]); ix = acc(p["indices"]).ravel(); g = {2: .11, 3: .11, 4: .16, 5: .09, 1: .22, 0: .24, 8: .22, 7: .16, 6: .16}.get(m, .19)
        key = np.unique(np.floor(v / g).astype(int), axis=0, return_inverse=True)[1].ravel(); c = key.max() + 1; w = np.bincount(key, minlength=c)[:, None]; mp = np.stack([np.bincount(key, v[:, k], c) for k in range(3)], 1) / w; mn = np.stack([np.bincount(key, nn[:, k], c) for k in range(3)], 1); mn /= np.linalg.norm(mn, axis=1, keepdims=True) + 1e-9
        tr = key[ix].reshape(-1, 3); tr = tr[(tr[:, 0] != tr[:, 1]) & (tr[:, 1] != tr[:, 2]) & (tr[:, 0] != tr[:, 2])]; tr = tr[np.unique(np.sort(tr, 1), axis=0, return_index=True)[1]]
        P.append(mp); N.append(mn); M.append(np.full(c, m + part * 32)); I.append(tr + off); off += c
P = np.concatenate(P); N = np.concatenate(N); M = np.concatenate(M); I = np.concatenate(I).ravel(); assert off < 65536; q = np.abs(P).max() / 32767
out = struct.pack("<IIf", off, len(I), q) + np.round(P / q).astype("<i2").tobytes() + b"\0" * ((-off * 6) % 4) + np.concatenate([np.round(N * 127), M[:, None]], 1).astype("i1").tobytes() + I.astype("<u2").tobytes()
(R / "web/run/assets/glimo.mesh").write_bytes(out); print(off, "vertices", len(I) // 3, "triangles", len(out), "bytes", P.min(0).round(2), P.max(0).round(2))
