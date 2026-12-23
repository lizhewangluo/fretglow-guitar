#!/usr/bin/env python3
"""Export compact 21-bone Loop-subdivided real human 3D hand rig (Left + Right mirrored)
from S2EP06 hand_anatomical_baked.glb into public/models/realpose_hands_v1.{bin,json}.

Binary layout (little-endian, single unmirrored LEFT hand skin mesh; RIGHT hand mirrors X at runtime in 2ms):
- positions:  vertexCount * 3 * float32 (cm, scale_cm = 0.68)
- normals:    vertexCount * 3 * int8    (unit normals quantized to [-127, 127])
- skinIndex:  vertexCount * 4 * uint8
- skinWeight: vertexCount * 4 * uint8   (normalized weights quantized to [0, 255])
- indices:    indexCount  * 1 * uint16
"""

from __future__ import annotations

import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np

ANAT_GLB = Path(
    r"C:\Users\黑马\.gemini\antigravity\scratch\jiayin-guitar-daily\episodes\s2-ep06-zhende-aini-3d-realpose\assets\real_hands_eval\hand_anatomical_baked.glb"
)
OUT_DIR = Path(r"C:\Users\黑马\.gemini\antigravity\scratch\fretglow-guitar\public\models")
SCALE_CM = 0.68

ANAT_BONE_ALIAS = {
    "radius_ulna": "wrist",
    "index_meta": "index-finger-metacarpal",
    "index_prox": "index-finger-phalanx-proximal",
    "index_midd": "index-finger-phalanx-intermediate",
    "index_dist": "index-finger-phalanx-distal",
    "midd_meta": "middle-finger-metacarpal",
    "midd_prox": "middle-finger-phalanx-proximal",
    "midd_midd": "middle-finger-phalanx-intermediate",
    "midd_dist": "middle-finger-phalanx-distal",
    "ring_meta": "ring-finger-metacarpal",
    "ring_prox": "ring-finger-phalanx-proximal",
    "ring_midd": "ring-finger-phalanx-intermediate",
    "ring_dist": "ring-finger-phalanx-distal",
    "pinky_meta": "pinky-finger-metacarpal",
    "pinky_prox": "pinky-finger-phalanx-proximal",
    "pinky_midd": "pinky-finger-phalanx-intermediate",
    "pinky_dist": "pinky-finger-phalanx-distal",
    "thumb_trapez": "thumb-trapez",
    "thumb_meta": "thumb-metacarpal",
    "thumb_prox": "thumb-phalanx-proximal",
    "thumb_dist": "thumb-phalanx-distal",
}


def _rotmat_to_quat_xyzw(R: np.ndarray) -> list[float]:
    tr = float(R[0, 0] + R[1, 1] + R[2, 2])
    if tr > 0.0:
        s = math.sqrt(tr + 1.0) * 2.0
        w = 0.25 * s
        x = (R[2, 1] - R[1, 2]) / s
        y = (R[0, 2] - R[2, 0]) / s
        z = (R[1, 0] - R[0, 1]) / s
    elif R[0, 0] > R[1, 1] and R[0, 0] > R[2, 2]:
        s = math.sqrt(1.0 + R[0, 0] - R[1, 1] - R[2, 2]) * 2.0
        w = (R[2, 1] - R[1, 2]) / s
        x = 0.25 * s
        y = (R[0, 1] + R[1, 0]) / s
        z = (R[0, 2] + R[2, 0]) / s
    elif R[1, 1] > R[2, 2]:
        s = math.sqrt(1.0 + R[1, 1] - R[0, 0] - R[2, 2]) * 2.0
        w = (R[0, 2] - R[2, 0]) / s
        x = (R[0, 1] + R[1, 0]) / s
        y = 0.25 * s
        z = (R[1, 2] + R[2, 1]) / s
    else:
        s = math.sqrt(1.0 + R[2, 2] - R[0, 0] - R[1, 1]) * 2.0
        w = (R[1, 0] - R[0, 1]) / s
        x = (R[0, 2] + R[2, 0]) / s
        y = (R[1, 2] + R[2, 1]) / s
        z = 0.25 * s
    n = math.sqrt(x * x + y * y + z * z + w * w)
    return [float(x / n), float(y / n), float(z / n), float(w / n)]


def _quat_to_mat4(q: list[float]) -> np.ndarray:
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0.0],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0.0],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0.0],
            [0.0, 0.0, 0.0, 1.0],
        ],
        dtype=np.float64,
    )


def _slerp_q(q1, q2, t):
    a = np.array(q1, dtype=np.float64)
    b = np.array(q2, dtype=np.float64)
    a /= np.linalg.norm(a)
    b /= np.linalg.norm(b)
    dot = float(np.dot(a, b))
    if dot < 0.0:
        b = -b
        dot = -dot
    if dot > 0.9995:
        r = a + t * (b - a)
        return r / np.linalg.norm(r)
    th0 = math.acos(max(-1.0, min(1.0, dot)))
    th = th0 * t
    return (math.cos(th) - dot * math.sin(th) / math.sin(th0)) * a + (math.sin(th) / math.sin(th0)) * b


def main():
    assert ANAT_GLB.exists(), f"Missing {ANAT_GLB}"
    data = ANAT_GLB.read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    g = json.loads(data[20 : 20 + jlen].decode("utf-8"))
    bin_start = 20 + jlen + 8

    def read_acc(ai: int) -> np.ndarray:
        acc = g["accessors"][ai]
        bv = g["bufferViews"][acc["bufferView"]]
        off = bin_start + bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        nc = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[acc["type"]]
        dt = {5126: np.float32, 5123: np.uint16, 5121: np.uint8}[acc["componentType"]]
        arr = np.frombuffer(data, dtype=dt, count=acc["count"] * nc, offset=off).copy()
        return arr.reshape(acc["count"], nc) if nc > 1 else arr

    sk = g["skins"][0]
    joint_nodes = sk["joints"]
    node_to_joint = {ni: ji for ji, ni in enumerate(joint_nodes)}
    joint_raw_names = [g["nodes"][ni]["name"] for ni in joint_nodes]

    parent_joint = [-1] * len(joint_nodes)
    for ji, ni in enumerate(joint_nodes):
        for ch in g["nodes"][ni].get("children", []):
            if ch in node_to_joint:
                parent_joint[node_to_joint[ch]] = ji

    def sample_anim_rot(anim_name: str, frame_idx: int) -> dict[str, list[float]]:
        out: dict[str, list[float]] = {}
        anim = [a for a in g.get("animations", []) if a.get("name") == anim_name][0]
        for ch in anim["channels"]:
            if ch["target"]["path"] == "rotation":
                ni = ch["target"]["node"]
                nm = g["nodes"][ni]["name"]
                arr = read_acc(anim["samplers"][ch["sampler"]]["output"])
                fi = min(frame_idx, len(arr) - 1)
                q = arr[fi].astype(np.float64)
                q /= np.linalg.norm(q)
                out[nm] = [float(v) for v in q]
        return out

    pose_ok_raw = sample_anim_rot("Pose_OK", 0)
    pose_fist_flat_raw = sample_anim_rot("RigAction", 210)
    pose_fist_closed_raw = sample_anim_rot("RigAction", 240)

    pr0 = g["meshes"][0]["primitives"][0]
    V_skin_raw = read_acc(pr0["attributes"]["POSITION"]).astype(np.float64)
    J_skin_raw = read_acc(pr0["attributes"]["JOINTS_0"]).astype(np.uint8)
    W_skin_raw = read_acc(pr0["attributes"]["WEIGHTS_0"]).astype(np.float32)
    F_skin_raw = read_acc(pr0["indices"]).astype(np.uint32).reshape(-1, 3).copy()

    def compute_world_mats(local_ts, local_qs):
        wm = [None] * len(joint_nodes)

        def get_w(ji: int) -> np.ndarray:
            if wm[ji] is None:
                M = _quat_to_mat4(local_qs[ji])
                M[:3, 3] = local_ts[ji]
                p = parent_joint[ji]
                wm[ji] = (get_w(p) @ M) if p != -1 else M
            return wm[ji]

        for ji in range(len(joint_nodes)):
            get_w(ji)
        return wm

    rest_ts_raw = [list(g["nodes"][ni].get("translation", [0.0, 0.0, 0.0])) for ni in joint_nodes]
    rest_qs_raw = [list(g["nodes"][ni].get("rotation", [0.0, 0.0, 0.0, 1.0])) for ni in joint_nodes]
    wm_raw = compute_world_mats(rest_ts_raw, rest_qs_raw)

    dist_tip_local_len: dict[str, float] = {}
    for raw_bn, logical_fn in (
        ("index_dist", "index-finger"),
        ("midd_dist", "middle-finger"),
        ("ring_dist", "ring-finger"),
        ("pinky_dist", "pinky-finger"),
        ("thumb_dist", "thumb"),
    ):
        bi = joint_raw_names.index(raw_bn)
        Wb = wm_raw[bi]
        origin = Wb[:3, 3]
        bdir = Wb[:3, 1] / np.linalg.norm(Wb[:3, 1])
        mask = np.any((J_skin_raw == bi) & (W_skin_raw > 0.5), axis=1)
        projs = (V_skin_raw[mask] - origin) @ bdir
        dist_tip_local_len[logical_fn] = float(np.percentile(projs, 94)) * SCALE_CM

    midd_prox_idx = joint_raw_names.index("midd_prox")
    palm_anchor_raw = wm_raw[midd_prox_idx][:3, 3] * SCALE_CM

    # 1-level Loop subdivision on skin mesh (5,574 -> 22,296 silky smooth human tris!)
    V = V_skin_raw * SCALE_CM
    J = J_skin_raw.copy()
    W = W_skin_raw.copy()
    F = F_skin_raw.copy()

    keys = [tuple(np.round(p, 4)) for p in V]
    k2u: dict[tuple[float, float, float], int] = {}
    v2u = np.zeros(len(V), dtype=np.int32)
    U_pos = []
    for vi, k in enumerate(keys):
        ui = k2u.get(k)
        if ui is None:
            ui = len(U_pos)
            k2u[k] = ui
            U_pos.append(V[vi])
        v2u[vi] = ui
    U_pos_arr = np.array(U_pos, dtype=np.float64)
    n_u = len(U_pos_arr)
    u_nbrs: list[set[int]] = [set() for _ in range(n_u)]
    u_edge_opp: dict[tuple[int, int], list[int]] = defaultdict(list)
    for a, b, c in F:
        ua, ub, uc = int(v2u[a]), int(v2u[b]), int(v2u[c])
        u_nbrs[ua].update((ub, uc))
        u_nbrs[ub].update((ua, uc))
        u_nbrs[uc].update((ua, ub))
        for p1, p2, po in ((ua, ub, uc), (ub, uc, ua), (uc, ua, ub)):
            u_edge_opp[(min(p1, p2), max(p1, p2))].append(po)

    U_new = U_pos_arr.copy()
    for ui in range(n_u):
        nbrs = list(u_nbrs[ui])
        k = len(nbrs)
        if k < 3:
            continue
        if any(len(u_edge_opp[(min(ui, nb), max(ui, nb))]) < 2 for nb in nbrs):
            continue
        beta = 3.0 / 16.0 if k == 3 else (3.0 / (8.0 * k))
        U_new[ui] = (1.0 - k * beta) * U_pos_arr[ui] + beta * U_pos_arr[nbrs].sum(axis=0)

    V_out = [U_new[v2u[vi]] for vi in range(len(V))]
    J_out = list(J)
    W_out = list(W)
    edge_vid: dict[tuple[int, int], int] = {}

    def get_mid(vi: int, vj: int) -> int:
        ek = (vi, vj) if vi < vj else (vj, vi)
        mv = edge_vid.get(ek)
        if mv is not None:
            return mv
        ui, uj = int(v2u[vi]), int(v2u[vj])
        opps = u_edge_opp[(min(ui, uj), max(ui, uj))]
        if len(opps) == 2:
            mp = 0.375 * (U_pos_arr[ui] + U_pos_arr[uj]) + 0.125 * (U_pos_arr[opps[0]] + U_pos_arr[opps[1]])
        else:
            mp = 0.5 * (U_pos_arr[ui] + U_pos_arr[uj])
        bw: dict[int, float] = defaultdict(float)
        for r in range(4):
            bw[int(J[vi, r])] += 0.5 * float(W[vi, r])
            bw[int(J[vj, r])] += 0.5 * float(W[vj, r])
        top4 = sorted(bw.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(w for _, w in top4) or 1.0
        mj = np.zeros(4, dtype=np.uint8)
        mw = np.zeros(4, dtype=np.float32)
        for idx_r, (bi_r, w_r) in enumerate(top4):
            mj[idx_r] = bi_r
            mw[idx_r] = w_r / tot
        mv = len(V_out)
        V_out.append(mp)
        J_out.append(mj)
        W_out.append(mw)
        edge_vid[ek] = mv
        return mv

    F_new = []
    for a, b, c in F:
        a, b, c = int(a), int(b), int(c)
        ab = get_mid(a, b)
        bc = get_mid(b, c)
        ca = get_mid(c, a)
        F_new.extend([(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)])

    V = np.array(V_out, dtype=np.float64)
    J = np.array(J_out, dtype=np.uint8)
    W = np.array(W_out, dtype=np.float32)
    F = np.array(F_new, dtype=np.uint32)

    # Smooth nail-bed cutouts & thumb-index web cleft for silky transparent fingertips!
    adj_v: list[set[int]] = [set() for _ in range(len(V))]
    for a, b, c in F:
        ia, ib, ic = int(a), int(b), int(c)
        adj_v[ia].update((ib, ic))
        adj_v[ib].update((ia, ic))
        adj_v[ic].update((ia, ib))

    smooth_mask = np.zeros(len(V), dtype=bool)
    for raw_bn, logical_fn in (
        ("index_dist", "index-finger"),
        ("midd_dist", "middle-finger"),
        ("ring_dist", "ring-finger"),
        ("pinky_dist", "pinky-finger"),
        ("thumb_dist", "thumb"),
    ):
        bi = joint_raw_names.index(raw_bn)
        Wb = wm_raw[bi]
        origin = Wb[:3, 3] * SCALE_CM
        bdir = Wb[:3, 1] / np.linalg.norm(Wb[:3, 1])
        m_bone = (J[:, 0] == bi) & (W[:, 0] > 0.45)
        if np.any(m_bone):
            projs = (V[m_bone] - origin) @ bdir
            idxs = np.where(m_bone)[0]
            smooth_mask[idxs[projs > dist_tip_local_len[logical_fn] * 0.56]] = True
    bi_tm = joint_raw_names.index("thumb_meta")
    bi_ip = joint_raw_names.index("index_prox")
    smooth_mask |= ((J[:, 0] == bi_tm) & (J[:, 1] == bi_ip)) | ((J[:, 0] == bi_ip) & (J[:, 1] == bi_tm))
    s_idxs = np.where(smooth_mask)[0]
    for _ in range(4):
        V_tmp = V.copy()
        for vi in s_idxs:
            nb = adj_v[vi]
            if len(nb) >= 3:
                V_tmp[vi] = 0.52 * V[vi] + 0.48 * V[list(nb)].mean(axis=0)
        V = V_tmp

    # Weld smooth normals across UV seams
    v0, v1, v2 = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    N_acc = np.zeros_like(V)
    np.add.at(N_acc, F[:, 0], fn)
    np.add.at(N_acc, F[:, 1], fn)
    np.add.at(N_acc, F[:, 2], fn)
    weld_map: dict[tuple[float, float, float], np.ndarray] = {}
    v_keys = [tuple(np.round(p, 4)) for p in V]
    for vi, k in enumerate(v_keys):
        weld_map[k] = weld_map[k] + N_acc[vi] if k in weld_map else N_acc[vi].copy()
    N = np.array([weld_map[k] for k in v_keys], dtype=np.float64)
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

    # Quantize compact binary buffer
    pos_f32 = V.astype(np.float32)
    norm_i8 = np.clip(np.round(N * 127.0), -127, 127).astype(np.int8)
    jidx_u8 = J.astype(np.uint8)
    # Normalize weights cleanly to sum to 255
    w_sum = np.maximum(W.sum(axis=1, keepdims=True), 1e-6)
    jwt_u8 = np.clip(np.round((W / w_sum) * 255.0), 0, 255).astype(np.uint8)
    idx_u16 = F.reshape(-1).astype(np.uint16)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bin_bytes = (
        pos_f32.tobytes()
        + norm_i8.tobytes()
        + jidx_u8.tobytes()
        + jwt_u8.tobytes()
        + idx_u16.tobytes()
    )
    bin_path = OUT_DIR / "realpose_hands_v1.bin"
    bin_path.write_bytes(bin_bytes)

    def build_meta(mirror_x: bool) -> dict:
        sx = -1.0 if mirror_x else 1.0

        def mir_t(t):
            return [round(float(t[0] * SCALE_CM * sx), 5), round(float(t[1] * SCALE_CM), 5), round(float(t[2] * SCALE_CM), 5)]

        def mir_q(q):
            if mirror_x:
                return [round(float(q[0]), 6), round(float(-q[1]), 6), round(float(-q[2]), 6), round(float(q[3]), 6)]
            return [round(float(q[0]), 6), round(float(q[1]), 6), round(float(q[2]), 6), round(float(q[3]), 6)]

        loc_ts = [mir_t(rest_ts_raw[ji]) for ji in range(len(joint_nodes))]
        loc_qs = [mir_q(rest_qs_raw[ji]) for ji in range(len(joint_nodes))]
        wm = compute_world_mats(loc_ts, loc_qs)

        bones_meta = []
        for ji, ni in enumerate(joint_nodes):
            raw_nm = g["nodes"][ni]["name"]
            alias = ANAT_BONE_ALIAS[raw_nm]
            inv_colmajor = np.linalg.inv(wm[ji]).T.reshape(-1)
            bones_meta.append(
                {
                    "name": alias,
                    "parent": int(parent_joint[ji]),
                    "t": loc_ts[ji],
                    "r": loc_qs[ji],
                    "qOK": mir_q(pose_ok_raw.get(raw_nm, rest_qs_raw[ji])),
                    "qFistFlat": mir_q(pose_fist_flat_raw.get(raw_nm, rest_qs_raw[ji])),
                    "qFistClosed": mir_q(pose_fist_closed_raw.get(raw_nm, rest_qs_raw[ji])),
                    "inv": [round(float(v), 6) for v in inv_colmajor],
                }
            )

        palm_anchor = [
            round(float(palm_anchor_raw[0] * sx), 4),
            round(float(palm_anchor_raw[1]), 4),
            round(float(palm_anchor_raw[2]), 4),
        ]

        pick_seat = None
        if mirror_x:
            pose_qs = list(loc_qs)
            for ji, bm in enumerate(bones_meta):
                bn = bm["name"]
                if bn == "index-finger-phalanx-proximal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.78)
                elif bn == "index-finger-phalanx-intermediate": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.90)
                elif bn == "index-finger-phalanx-distal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.78)
                elif bn == "middle-finger-phalanx-proximal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.80)
                elif bn == "middle-finger-phalanx-intermediate": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.88)
                elif bn == "middle-finger-phalanx-distal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.76)
                elif bn == "ring-finger-phalanx-proximal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.84)
                elif bn == "ring-finger-phalanx-intermediate": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.90)
                elif bn == "ring-finger-phalanx-distal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.80)
                elif bn == "pinky-finger-phalanx-proximal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.88)
                elif bn == "pinky-finger-phalanx-intermediate": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.94)
                elif bn == "pinky-finger-phalanx-distal": pose_qs[ji] = _slerp_q(bm["r"], bm["qFistFlat"], 0.84)
                elif bn == "thumb-trapez": pose_qs[ji] = _slerp_q(bm["qOK"], bm["qFistClosed"], 0.30)
                elif bn == "thumb-metacarpal": pose_qs[ji] = _slerp_q(bm["qOK"], bm["qFistClosed"], 0.30)
                elif bn == "thumb-phalanx-proximal": pose_qs[ji] = _slerp_q(bm["qOK"], bm["qFistClosed"], 0.15)
                elif bn == "thumb-phalanx-distal": pose_qs[ji] = _slerp_q(bm["r"], bm["qOK"], 0.08)

            wm_pose = compute_world_mats(loc_ts, pose_qs)
            bm_pose = [wm_pose[ji] @ np.linalg.inv(wm[ji]) for ji in range(len(joint_nodes))]

            V_m = V_skin_raw.copy() * SCALE_CM
            V_m[:, 0] *= -1.0
            V_posed = np.zeros_like(V_m)
            for k in range(4):
                for ji_u in np.unique(J_skin_raw[:, k]):
                    sel = (J_skin_raw[:, k] == ji_u) & (W_skin_raw[:, k] > 0)
                    if np.any(sel):
                        M = bm_pose[int(ji_u)]
                        V_posed[sel] += W_skin_raw[sel, k : k + 1] * (V_m[sel] @ M[:3, :3].T + M[:3, 3])

            pr_n = g["meshes"][1]["primitives"][0]
            Vn_m = read_acc(pr_n["attributes"]["POSITION"]).astype(np.float64) * SCALE_CM
            Vn_m[:, 0] *= -1.0
            Jn_m = read_acc(pr_n["attributes"]["JOINTS_0"]).astype(np.uint8)

            bi_td = joint_raw_names.index("thumb_dist")
            bi_im = joint_raw_names.index("index_midd")
            bi_id = joint_raw_names.index("index_dist")
            M_td = bm_pose[bi_td]
            vn_td = Vn_m[Jn_m[:, 0] == bi_td] @ M_td[:3, :3].T + M_td[:3, 3]
            vt_td = V_posed[J_skin_raw[:, 0] == bi_td]
            vi_sd = V_posed[(J_skin_raw[:, 0] == bi_im) | (J_skin_raw[:, 0] == bi_id)]

            t_ctr = vt_td.mean(axis=0)
            t_dir = wm_pose[bi_td][:3, 1]
            t_dir /= np.linalg.norm(t_dir)
            t_dors = vn_td.mean(axis=0) - t_ctr
            t_dors = t_dors - np.dot(t_dors, t_dir) * t_dir
            t_dors /= np.linalg.norm(t_dors)
            t_side = np.cross(t_dors, t_dir)
            t_side /= np.linalg.norm(t_side)

            pad_p = (vt_td - t_ctr) @ t_dors
            t_pad_pts = vt_td[pad_p < np.percentile(pad_p, 25)]
            t_pad_mid = t_pad_pts.mean(axis=0)
            d_pl = np.sqrt(np.maximum(0.0, ((vi_sd - t_pad_mid) ** 2).sum(axis=1) - ((vi_sd - t_pad_mid) @ t_dors) ** 2))
            t_bot = ((t_pad_pts - t_ctr) @ t_dors).min()
            i_top = ((vi_sd[d_pl < 1.2] - t_ctr) @ t_dors).max()
            seat_ctr = t_pad_mid + (0.5 * (t_bot + i_top) - (t_pad_mid - t_ctr) @ t_dors) * t_dors

            alpha = math.radians(32.0)
            tip_dir_m = math.cos(alpha) * t_side + math.sin(alpha) * t_dir
            tip_dir_m /= np.linalg.norm(tip_dir_m)
            pY_m = -tip_dir_m
            pZ_m = -t_dors
            pX_m = np.cross(pY_m, pZ_m)
            pX_m /= np.linalg.norm(pX_m)
            t_max = float(((vt_td - seat_ctr) @ tip_dir_m).max())
            i_max = float(((vi_sd - seat_ctr) @ tip_dir_m).max())
            tip_reach = max(t_max, i_max) + 0.64
            tip_m = seat_ctr + tip_reach * tip_dir_m + 0.14 * pX_m
            R_pick = np.column_stack([pX_m, pY_m, pZ_m])
            pick_seat = {
                "pos": [round(float(v), 5) for v in tip_m],
                "quat": [round(float(v), 6) for v in _rotmat_to_quat_xyzw(R_pick)],
            }
            print(f"Pick cross-pinch seat locked: gap={t_bot-i_top:.3f}cm, reach={tip_reach:.2f}cm")

        return {
            "bones": bones_meta,
            "tipLens": {k: round(v, 4) for k, v in dist_tip_local_len.items()},
            "palmAnchor": palm_anchor,
            "pickSeat": pick_seat,
            "isRight": mirror_x,
        }

    meta_obj = {
        "version": 1,
        "scaleCm": SCALE_CM,
        "vertexCount": int(len(pos_f32)),
        "indexCount": int(len(idx_u16)),
        "left": build_meta(False),
        "right": build_meta(True),
    }
    json_path = OUT_DIR / "realpose_hands_v1.json"
    json_path.write_text(json.dumps(meta_obj, separators=(",", ":")), encoding="utf-8")

    print(
        f"Exported realpose_hands_v1: verts={len(pos_f32)}, tris={len(idx_u16)//3}, "
        f"bin={bin_path.stat().st_size/1024:.1f} KB, json={json_path.stat().st_size/1024:.1f} KB"
    )


if __name__ == "__main__":
    main()
