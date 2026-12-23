import * as THREE from 'three';

// =====================================================================
// STANDARD PLAYER-POV / TAB-ALIGNED 3D GUITAR COORDINATES (1 unit = 1 cm)
// Matches 6-Line TAB 1:1 AND Douyin reference layout:
// - Nut (0) on LEFT at X = 0.0 -> Frets 1..12 increase LEFT -> RIGHT (+X)
// - Soundhole / Pickups further RIGHT at X = +31.5, Bridge at X = +39.0
// - 1e (thinnest treble, 1弦) on TOP at Y = +2.00
// - 6E (thickest bass,  6弦) on BOTTOM at Y = -2.00
// - Fretboard top surface at Z = 0.00, Metallic strings at Z = +0.24
// =====================================================================
export const G3D = {
  NUT_X: 0.0,
  NECK_END_X: 25.0,
  SOUNDHOLE_X: 32.0,
  BRIDGE_X: 39.2,
  NECK_TOP_Y: 2.58,
  NECK_BOTTOM_Y: -2.58,
  // Index s follows app convention: s=0 is 6E (thickest, BOTTOM), s=5 is 1e (thinnest, TOP)!
  STRING_YS: [-2.0, -1.2, -0.4, 0.4, 1.2, 2.0] as const,
  STRING_Z: 0.24,
  STRING_RADII: [0.072, 0.06, 0.05, 0.04, 0.032, 0.026] as const,
};

/** 12-TET tapered fret wire X position (0 = Nut on left, 1..12 increasing rightward) */
export function fret3DToX(fret: number): number {
  const clamped = Math.max(0, Math.min(12, fret));
  if (clamped === 0) return G3D.NUT_X;
  const decay = 0.946;
  const ratio = 1 - Math.pow(decay, clamped);
  const maxRatio = 1 - Math.pow(decay, 12);
  return G3D.NUT_X + (ratio / maxRatio) * (G3D.NECK_END_X - G3D.NUT_X);
}

/** Exact pressing position just behind fret wire f (toward fret f-1 on left) */
export function fret3DPressX(fret: number): number {
  if (fret <= 0) return G3D.NUT_X - 0.55;
  const wPrev = fret3DToX(fret - 1);
  const wCurr = fret3DToX(fret);
  return wPrev + (wCurr - wPrev) * 0.66;
}

/** Visual center of fret space f */
export function fret3DCenterX(fret: number): number {
  if (fret <= 0) return G3D.NUT_X - 0.55;
  return (fret3DToX(fret - 1) + fret3DToX(fret)) * 0.5;
}

// =====================================================================
// TRANSLUCENT ICE-BLUE HOLOGRAPHIC GLASS + FRESNEL RIM SHADER MATERIALS
// Matches the signature high-tech 3D crystal-wireframe hand style!
// =====================================================================
export interface HoloHandMaterials {
  baseGlassMat: THREE.ShaderMaterial;
  wireMat: THREE.LineBasicMaterial;
  cuffGlassMat: THREE.ShaderMaterial;
  pickMat: THREE.MeshPhysicalMaterial;
  createTipGlassMat: () => THREE.ShaderMaterial;
  dispose: () => void;
}

function makeHoloGlassShader(
  coreHex: string,
  rimHex: string,
  baseOpacity: number,
  rimOpacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uGlowColor: { value: new THREE.Color('#fbbf24') },
      uGlowStrength: { value: 0.0 },
      uBaseOpacity: { value: baseOpacity },
      uRimOpacity: { value: rimOpacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vHeightT;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        vHeightT = clamp((position.y + 0.3) / 2.2, 0.0, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uGlowColor;
      uniform float uGlowStrength;
      uniform float uBaseOpacity;
      uniform float uRimOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vHeightT;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.05);

        // Soft top-left studio glass specular catchlight
        vec3 L = normalize(vec3(-0.35, 0.55, 0.78));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.48;

        vec3 col = mix(uCoreColor, uRimColor, fresnel * 0.92) + vec3(spec);

        // Internal luminous fingertip glow when finger is actively pressing/plucking
        float tipMask = smoothstep(0.18, 0.95, vHeightT);
        float glowAmt = uGlowStrength * tipMask;
        col = mix(col, uGlowColor, glowAmt * 0.85) + uGlowColor * (glowAmt * 0.42);

        float alpha = mix(uBaseOpacity, uRimOpacity, fresnel) + spec * 0.25 + glowAmt * 0.45;
        gl_FragColor = vec4(col, clamp(alpha, 0.14, 0.96));
      }
    `,
  });
}

export function createHoloHandMaterials(): HoloHandMaterials {
  const extraMats: THREE.Material[] = [];
  const baseGlassMat = makeHoloGlassShader('#254b84', '#cfeaff', 0.24, 0.86);
  const cuffGlassMat = makeHoloGlassShader('#18335d', '#8ec5fc', 0.2, 0.72);
  const wireMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#bae6fd'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const pickMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fa2d48'),
    emissive: new THREE.Color('#e11d48'),
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  return {
    baseGlassMat,
    wireMat,
    cuffGlassMat,
    pickMat,
    createTipGlassMat: () => {
      const m = makeHoloGlassShader('#254b84', '#d8f1ff', 0.26, 0.88);
      extraMats.push(m);
      return m;
    },
    dispose: () => {
      baseGlassMat.dispose();
      cuffGlassMat.dispose();
      wireMat.dispose();
      pickMat.dispose();
      extraMats.forEach((m) => m.dispose());
    },
  };
}

// =====================================================================
// CLEAN QUAD-TOPOLOGY WIREFRAME GENERATOR (Blender/Maya Subdivision Look!)
// =====================================================================
function buildQuadGridLines(
  rows: number,
  cols: number,
  sampleFn: (r: number, c: number) => THREE.Vector3,
  closedCols = true
): THREE.BufferGeometry {
  const verts: number[] = [];
  const grid: THREE.Vector3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const row: THREE.Vector3[] = [];
    for (let c = 0; c <= cols; c++) {
      row.push(sampleFn(r, c));
    }
    grid.push(row);
  }
  // Circumferential rings (every row)
  for (let r = 0; r <= rows; r++) {
    const maxC = closedCols ? cols : cols - 1;
    for (let c = 0; c < maxC; c++) {
      const a = grid[r][c];
      const b = grid[r][c + 1];
      verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  // Longitudinal ribs (every 2nd col for crisp non-cluttered mesh grid)
  for (let c = 0; c < cols; c += 2) {
    for (let r = 0; r < rows; r++) {
      const a = grid[r][c];
      const b = grid[r + 1][c];
      verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return geo;
}

// =====================================================================
// SCULPTED 3D ANATOMICAL PHALANX + PALM + QUAD WIREFRAME BUILDERS
// =====================================================================
function createPhalanxWithQuadWire(
  len: number,
  rBase: number,
  rMid: number,
  rTip: number,
  isDistal: boolean
): { meshGeo: THREE.BufferGeometry; wireGeo: THREE.BufferGeometry } {
  const pts: THREE.Vector2[] = [];
  const capSegs = 5;
  for (let i = 0; i <= capSegs; i++) {
    const a = -Math.PI * 0.5 + (Math.PI * 0.5 * i) / capSegs;
    pts.push(new THREE.Vector2(Math.max(0.002, Math.cos(a) * rBase * 0.94), Math.sin(a) * rBase * 0.78));
  }
  const shaftSegs = 8;
  for (let i = 1; i <= shaftSegs; i++) {
    const t = i / shaftSegs;
    const y = t * len;
    let r = t < 0.5 ? THREE.MathUtils.lerp(rBase, rMid, t * 2) : THREE.MathUtils.lerp(rMid, rTip, (t - 0.5) * 2);
    r -= Math.sin(t * Math.PI) * (rMid * 0.06);
    if (isDistal) r += Math.exp(-Math.pow((t - 0.84) / 0.16, 2)) * (rTip * 0.05);
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  for (let i = 1; i <= capSegs; i++) {
    const a = (Math.PI * 0.5 * i) / capSegs;
    const tipY = isDistal ? 0.96 : 0.78;
    pts.push(new THREE.Vector2(Math.max(0.002, Math.cos(a) * rTip * 0.98), len + Math.sin(a) * rTip * tipY));
  }

  const radialSegs = 20;
  const meshGeo = new THREE.LatheGeometry(pts, radialSegs);
  const pos = meshGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let z = pos.getZ(i) * 0.9;
    if (isDistal && z < 0 && y > len * 0.42) {
      const padT = Math.min(1, (y - len * 0.42) / (len * 0.62));
      z -= Math.sin(padT * Math.PI) * rTip * 0.14;
    }
    pos.setZ(i, z);
  }
  meshGeo.computeVertexNormals();

  // Matching clean Blender-style quad wireframe rings on outer surface (+1.5% scale)
  const wireRows = 6;
  const wireCols = 12;
  const wireGeo = buildQuadGridLines(
    wireRows,
    wireCols,
    (rIdx, cIdx) => {
      const pIdx = Math.min(pts.length - 1, Math.round((rIdx / wireRows) * (pts.length - 1)));
      const rad = pts[pIdx].x * 1.015;
      const y = pts[pIdx].y;
      const phi = (cIdx / wireCols) * Math.PI * 2;
      return new THREE.Vector3(Math.sin(phi) * rad, y, Math.cos(phi) * rad * 0.9);
    },
    true
  );

  return { meshGeo, wireGeo };
}

function createPalmWithQuadWire(side: 'left' | 'right'): {
  meshGeo: THREE.BufferGeometry;
  wireGeo: THREE.BufferGeometry;
} {
  // True anatomical mirror chirality (with back of hand = +Z, palm = -Z, fingers growing toward +Y):
  // Right hand has thumb on -X; Left hand has thumb on +X (which becomes -X left after rotating 180° around Z to enter from 1弦 TOP!)
  const thumbSign = side === 'left' ? 1 : -1;
  // Realistic compact human palm proportions relative to 5.16-unit guitar neck (~4.5cm wide × 4.6cm tall)
  const deform = (ux: number, uy: number, uz: number): THREE.Vector3 => {
    const widthProfile = THREE.MathUtils.lerp(0.74, 1.06, (uy + 1) * 0.5);
    let x = ux * 2.25 * widthProfile;
    const y = uy * 2.35;
    let z = uz * 0.68;

    const xNorm = x / 2.3;
    z += (1 - xNorm * xNorm) * 0.15;

    const thenarDist = Math.hypot((x - thumbSign * 1.25) / 1.1, (y + 0.6) / 1.3);
    if (thenarDist < 1.2 && z < 0.2) {
      const m = Math.cos(Math.min(1, thenarDist / 1.2) * Math.PI * 0.5);
      z -= m * 0.32;
      x += thumbSign * m * 0.18;
    }

    if (y > 1.0 && z > 0) {
      for (const kx of [-1.82, -0.61, 0.61, 1.82]) {
        const kd = Math.hypot((x - kx) / 0.56, (y - 1.9) / 0.65);
        if (kd < 1) z += Math.cos(kd * Math.PI * 0.5) * 0.14;
      }
    }
    return new THREE.Vector3(x * 1.12, y, z);
  };

  const meshGeo = new THREE.SphereGeometry(1, 30, 22);
  const pos = meshGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = deform(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  meshGeo.computeVertexNormals();

  // Crisp quad topology grid over the 3D palm!
  const wRows = 8;
  const wCols = 16;
  const wireGeo = buildQuadGridLines(
    wRows,
    wCols,
    (r, c) => {
      const theta = ((r + 0.4) / (wRows + 0.8)) * Math.PI;
      const phi = (c / wCols) * Math.PI * 2;
      const ux = Math.sin(theta) * Math.cos(phi);
      const uy = Math.cos(theta);
      const uz = Math.sin(theta) * Math.sin(phi);
      return deform(ux, uy, uz).multiplyScalar(1.012);
    },
    true
  );

  return { meshGeo, wireGeo };
}

function createPick3DGeo(): THREE.BufferGeometry {
  // Sleek, realistic compact teardrop guitar pick (~1.1 units tall × 0.88 units wide — ~1 string-spacing!)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.72); // crisp sharp playing tip pointing cleanly toward active string
  shape.bezierCurveTo(0.42, 0.34, 0.52, -0.22, 0.36, -0.52);
  shape.bezierCurveTo(0.18, -0.68, -0.18, -0.68, -0.36, -0.52);
  shape.bezierCurveTo(-0.52, -0.22, -0.42, 0.34, 0, 0.72);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}

// =====================================================================
// HIERARCHICAL 3D HOLOGRAPHIC RIGGED HUMAN HAND
// =====================================================================
export interface FingerRig3D {
  name: 'index' | 'middle' | 'ring' | 'pinky' | 'thumb';
  mcpPivot: THREE.Group;
  pipPivot: THREE.Group;
  dipPivot: THREE.Group;
  tipMarker: THREE.Object3D;
  dipMarker: THREE.Object3D;
  tipGlassMat: THREE.ShaderMaterial;
  tipGlowMesh: THREE.Mesh;
  L1: number;
  L2: number;
  L3: number;
}

export interface RiggedHand3D {
  root: THREE.Group;
  wristPivot: THREE.Group;
  palmGroup: THREE.Group;
  fingers: {
    index: FingerRig3D;
    middle: FingerRig3D;
    ring: FingerRig3D;
    pinky: FingerRig3D;
    thumb: FingerRig3D;
  };
  pickMesh?: THREE.Mesh;
  dispose: () => void;
}

export function buildHoloHand3D(
  side: 'left' | 'right',
  mats: HoloHandMaterials
): RiggedHand3D {
  const disposables: THREE.BufferGeometry[] = [];
  const extraMats: THREE.Material[] = [];

  const root = new THREE.Group();
  const wristPivot = new THREE.Group();
  root.add(wristPivot);

  const palmGroup = new THREE.Group();
  palmGroup.position.set(0, 2.2, 0);
  wristPivot.add(palmGroup);

  // 1. Holographic 3D Palm + Quad Topology Wireframe
  const { meshGeo: palmGeo, wireGeo: palmWireGeo } = createPalmWithQuadWire(side);
  disposables.push(palmGeo, palmWireGeo);
  const palmMesh = new THREE.Mesh(palmGeo, mats.baseGlassMat);
  palmGroup.add(palmMesh);
  palmGroup.add(new THREE.LineSegments(palmWireGeo, mats.wireMat));

  // 2. Holographic Tapered Wrist & Forearm Stub with Quad Rings (compact, matching Douyin ref!)
  const armGeo = new THREE.CylinderGeometry(1.42, 1.82, 5.2, 18, 6);
  armGeo.scale(1.0, 1.0, 0.58);
  disposables.push(armGeo);
  const armMesh = new THREE.Mesh(armGeo, mats.cuffGlassMat);
  armMesh.position.set(0, -2.15, 0);
  wristPivot.add(armMesh);

  const armWireGeo = buildQuadGridLines(
    5,
    12,
    (r, c) => {
      const t = r / 5;
      const y = 0.45 - t * 5.2;
      const rad = THREE.MathUtils.lerp(1.44, 1.84, t);
      const phi = (c / 12) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(phi) * rad, y, Math.sin(phi) * rad * 0.59);
    },
    true
  );
  disposables.push(armWireGeo);
  wristPivot.add(new THREE.LineSegments(armWireGeo, mats.wireMat));

  // Tight localized fingertip glow aura (strictly 1-string diameter — never a giant blob!)
  const glowSphereGeo = new THREE.SphereGeometry(0.36, 16, 12);
  disposables.push(glowSphereGeo);

  const makeFinger = (
    name: FingerRig3D['name'],
    basePos: [number, number, number],
    L1: number,
    L2: number,
    L3: number,
    radii: [number, number, number, number]
  ): FingerRig3D => {
    const mcpPivot = new THREE.Group();
    // 'ZXY' applies sagittal flexion (X) in the finger plane FIRST, then lateral splay (Z) — matching solveLeftFingerIK3D 1:1!
    mcpPivot.rotation.order = 'ZXY';
    mcpPivot.position.set(basePos[0], basePos[1], basePos[2]);
    palmGroup.add(mcpPivot);

    // Proximal phalanx + quad wire
    const p1 = createPhalanxWithQuadWire(L1, radii[0], (radii[0] + radii[1]) * 0.5, radii[1], false);
    disposables.push(p1.meshGeo, p1.wireGeo);
    mcpPivot.add(new THREE.Mesh(p1.meshGeo, mats.baseGlassMat));
    mcpPivot.add(new THREE.LineSegments(p1.wireGeo, mats.wireMat));

    // PIP joint
    const pipPivot = new THREE.Group();
    pipPivot.position.set(0, L1, 0);
    mcpPivot.add(pipPivot);

    const p2 = createPhalanxWithQuadWire(L2, radii[1] * 0.98, (radii[1] + radii[2]) * 0.5, radii[2], false);
    disposables.push(p2.meshGeo, p2.wireGeo);
    pipPivot.add(new THREE.Mesh(p2.meshGeo, mats.baseGlassMat));
    pipPivot.add(new THREE.LineSegments(p2.wireGeo, mats.wireMat));

    // DIP joint with per-finger luminous tip shader!
    const dipPivot = new THREE.Group();
    dipPivot.position.set(0, L2, 0);
    pipPivot.add(dipPivot);

    const tipGlassMat = mats.createTipGlassMat();
    const p3 = createPhalanxWithQuadWire(L3, radii[2] * 0.98, (radii[2] + radii[3]) * 0.5, radii[3], true);
    disposables.push(p3.meshGeo, p3.wireGeo);
    dipPivot.add(new THREE.Mesh(p3.meshGeo, tipGlassMat));
    dipPivot.add(new THREE.LineSegments(p3.wireGeo, mats.wireMat));

    // Inner luminous energy orb inside active fingertip pad (lights up gold/cyan/finger-color on contact!)
    const tipGlowMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    extraMats.push(tipGlowMat);
    const tipGlowMesh = new THREE.Mesh(glowSphereGeo, tipGlowMat);
    tipGlowMesh.position.set(0, L3 * 0.96, 0);
    tipGlowMesh.scale.setScalar(radii[3] / 0.35);
    dipPivot.add(tipGlowMesh);

    const dipMarker = new THREE.Object3D();
    dipMarker.position.set(0, L3 * 0.75, radii[3] + 0.1);
    dipPivot.add(dipMarker);

    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, L3 + radii[3] * 0.45, -radii[3] * 0.25);
    dipPivot.add(tipMarker);

    return { name, mcpPivot, pipPivot, dipPivot, tipMarker, dipMarker, tipGlassMat, tipGlowMesh, L1, L2, L3 };
  };

  // Delicate, anatomically true 3D hand proportions (~0.58× scale vs guitar neck):
  // True mirror chirality:
  // - Right hand (xSign = +1): index=-1.82 .. pinky=+1.82, thumb=-2.10 (dorsal +Z, palm -Z)
  // - Left hand  (xSign = -1): index=+1.82 .. pinky=-1.82, thumb=+2.10 (dorsal +Z, palm -Z;
  //   when rotated 180° around Z to enter from the 1弦 TOP edge, index lands on LEFT Fret 1 & pinky on RIGHT Fret 4!)
  const xSign = side === 'left' ? -1 : 1;
  const index = makeFinger('index', [-1.82 * xSign, 2.02, 0.04], 2.18, 1.42, 1.15, [0.46, 0.41, 0.37, 0.33]);
  const middle = makeFinger('middle', [-0.61 * xSign, 2.18, 0.08], 2.42, 1.58, 1.22, [0.48, 0.43, 0.38, 0.34]);
  const ring = makeFinger('ring', [0.61 * xSign, 2.08, 0.04], 2.24, 1.46, 1.15, [0.45, 0.4, 0.36, 0.32]);
  const pinky = makeFinger('pinky', [1.82 * xSign, 1.78, -0.04], 1.82, 1.18, 0.98, [0.39, 0.35, 0.31, 0.28]);
  const thumb = makeFinger('thumb', [-2.1 * xSign, -0.45, -0.18], 1.82, 1.55, 1.28, [0.58, 0.51, 0.45, 0.4]);

  let pickMesh: THREE.Mesh | undefined;
  if (side === 'right') {
    const pickGeo = createPick3DGeo();
    disposables.push(pickGeo);
    pickMesh = new THREE.Mesh(pickGeo, mats.pickMat);
    // Sleek glossy crimson teardrop pick pinched cleanly between thumb pad & curled index side,
    // angled ~24° flatter toward camera so the iconic crimson teardrop silhouette reads unmistakably!
    pickMesh.position.set(0.32, 1.36, -0.22);
    pickMesh.rotation.set(-0.34, 0.24, 0.16);
    pickMesh.scale.set(1.18, 1.12, 1.0);
    thumb.dipPivot.add(pickMesh);
  }

  return {
    root,
    wristPivot,
    palmGroup,
    fingers: { index, middle, ring, pinky, thumb },
    pickMesh,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
    },
  };
}

// =====================================================================
// EXACT ANALYTICAL + CLOSED-LOOP 3D FINGER IK (ZERO OVERSHOOT / ZERO CROSSING!)
// =====================================================================
export interface FingerJointAngles {
  mcpZ: number;
  mcpX: number;
  pipX: number;
  dipX: number;
}

const _ikTmp = new THREE.Vector3();

/**
 * Solves exact 3-bone sagittal arch IK in palmGroup local space so the fingertip
 * arches cleanly OUT toward camera (+Z) and dives straight DOWN (-Z) onto `targetWorld`!
 */
export function solveLeftFingerIK3D(
  finger: FingerRig3D,
  palmGroup: THREE.Group,
  targetWorld: THREE.Vector3,
  isBarre = false
): FingerJointAngles {
  palmGroup.updateWorldMatrix(true, false);
  _ikTmp.copy(targetWorld);
  palmGroup.worldToLocal(_ikTmp);

  const dx = _ikTmp.x - finger.mcpPivot.position.x;
  const dy = _ikTmp.y - finger.mcpPivot.position.y;
  const dz = _ikTmp.z - finger.mcpPivot.position.z;

  // Lateral splay around Z (with 'ZXY' order, R_z rotates sagittal plane cleanly onto target fret X!)
  const rawYaw = Math.atan2(-dx, Math.max(0.8, dy));
  const mcpZ = THREE.MathUtils.clamp(rawYaw, -0.62, 0.62);

  // Exact forward reach u in the rotated sagittal plane + height v (+Z toward camera)
  const cosY = Math.cos(mcpZ);
  const sinY = Math.sin(mcpZ);
  const u = -dx * sinY + dy * cosY;
  const v = dz;

  if (isBarre && finger.name === 'index') {
    const aim = Math.atan2(v, Math.max(1.2, u));
    return { mcpZ: THREE.MathUtils.clamp(mcpZ, -0.22, 0.22), mcpX: aim + 0.06, pipX: -0.08, dipX: -0.06 };
  }

  const L1 = finger.L1;
  const L2 = finger.L2;
  // Exact distance from DIP pivot to tipMarker pad
  const L3 = finger.L3 + 0.14;

  // Upright perpendicular press approach (~ -72° diving straight down onto the string!)
  const dist = Math.hypot(u, v);
  const maxReach = L1 + L2 + L3 - 0.1;
  const stretch = THREE.MathUtils.clamp((dist - 2.3) / Math.max(0.8, maxReach - 2.3), 0, 1);
  const approach = THREE.MathUtils.lerp(-1.26, -0.58, stretch);

  const dipU = u - L3 * Math.cos(approach);
  const dipV = v - L3 * Math.sin(approach);

  const d = THREE.MathUtils.clamp(Math.hypot(dipU, dipV), Math.abs(L1 - L2) + 0.06, L1 + L2 - 0.04);
  const cosPip = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const pipBend = Math.PI - Math.acos(cosPip);
  const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  const baseAngle = Math.atan2(dipV, dipU);
  const mcpX = THREE.MathUtils.clamp(baseAngle + alpha, -0.18, 1.72);
  const pipX = THREE.MathUtils.clamp(-pipBend, -2.05, -0.1);
  const dipX = THREE.MathUtils.clamp(approach - (mcpX + pipX), -1.65, -0.1);

  return { mcpZ, mcpX, pipX, dipX };
}

// =====================================================================
// WARM STUDIO 3D GUITAR BUILDER (Left-to-Right Player POV matching Douyin Ref!)
// =====================================================================
export interface Guitar3DSceneRig {
  group: THREE.Group;
  stringMeshes: THREE.Mesh[];
  stringGlowMeshes: THREE.Mesh[];
  fretGlowMeshes: THREE.Mesh[];
  dispose: () => void;
}

function createSpruceWoodTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(220, 256, 28, 256, 256, 320);
  grad.addColorStop(0, '#e8b973');
  grad.addColorStop(0.5, '#c88940');
  grad.addColorStop(0.86, '#92551f');
  grad.addColorStop(1, '#582e0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2.5) {
    const a = 0.06 + Math.abs(Math.sin(y * 0.3)) * 0.07;
    ctx.strokeStyle = y % 5 < 2.5 ? `rgba(72, 32, 8, ${a})` : `rgba(255, 234, 192, ${a * 0.55})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + Math.sin(y * 0.08) * 2.5, 340, y - Math.cos(y * 0.07) * 2.5, 512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRosewoodTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1f1009');
  g.addColorStop(0.32, '#3b1f12');
  g.addColorStop(0.55, '#4b2818');
  g.addColorStop(1, '#1a0c06');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 180; i++) {
    const y = (i * 1.47) % 256;
    const x = (i * 67) % 380;
    const w = 65 + ((i * 43) % 140);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(12, 5, 2, 0.36)' : 'rgba(130, 74, 42, 0.20)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + (i % 2 === 0 ? 1 : -1));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildGuitar3D(isElectric: boolean): Guitar3DSceneRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const rwTex = createRosewoodTex();
  texs.push(rwTex);

  // ---- 1. Guitar Body on RIGHT side (X = +24 .. +44, Soundhole at X = +32.0) ----
  if (isElectric) {
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(23.8, 2.8);
    bodyShape.quadraticCurveTo(23.8, 5.6, 27.6, 6.7);
    bodyShape.quadraticCurveTo(35.8, 8.8, 45.5, 6.6);
    bodyShape.lineTo(45.5, -6.6);
    bodyShape.quadraticCurveTo(35.8, -8.8, 27.4, -6.7);
    bodyShape.quadraticCurveTo(23.8, -5.6, 23.8, -2.8);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 2.2,
      bevelEnabled: true,
      bevelThickness: 0.3,
      bevelSize: 0.28,
      bevelSegments: 4,
    });
    geos.push(bodyGeo);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c4a6e'),
      metalness: 0.42,
      roughness: 0.18,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
    mats.push(bodyMat);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.set(0, 0, -2.6);
    group.add(bodyMesh);

    // 3D 3-Ply Pearloid Cream Pickguard
    const pgShape = new THREE.Shape();
    pgShape.moveTo(25.2, 3.4);
    pgShape.quadraticCurveTo(29.2, 5.5, 36.2, 5.2);
    pgShape.quadraticCurveTo(37.6, 1.5, 36.4, -5.2);
    pgShape.quadraticCurveTo(29.0, -5.6, 25.2, -3.4);
    pgShape.closePath();
    const pgGeo = new THREE.ExtrudeGeometry(pgShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    geos.push(pgGeo);
    const pgMat = new THREE.MeshPhysicalMaterial({ color: '#e2e8f0', roughness: 0.24, clearcoat: 0.5 });
    mats.push(pgMat);
    const pgMesh = new THREE.Mesh(pgGeo, pgMat);
    pgMesh.position.set(0, 0, -0.32);
    group.add(pgMesh);

    // 3 Single-Coil Pickups + 18 Chrome Magnetic Pole Pieces
    const puGeo = new THREE.BoxGeometry(1.15, 5.4, 0.3);
    const poleGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 14);
    poleGeo.rotateX(Math.PI * 0.5);
    geos.push(puGeo, poleGeo);
    const puMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.92, roughness: 0.15 });
    mats.push(puMat, chromeMat);

    for (const px of [28.8, 32.0, 35.2]) {
      const pu = new THREE.Mesh(puGeo, puMat);
      pu.position.set(px, 0, -0.16);
      group.add(pu);
      for (const sy of G3D.STRING_YS) {
        const pole = new THREE.Mesh(poleGeo, chromeMat);
        pole.position.set(px, sy, -0.06);
        group.add(pole);
      }
    }

    // Chrome Bridge + 6 Saddles
    const brGeo = new THREE.BoxGeometry(2.1, 5.6, 0.34);
    const sadGeo = new THREE.BoxGeometry(0.85, 0.58, 0.42);
    geos.push(brGeo, sadGeo);
    const br = new THREE.Mesh(brGeo, chromeMat);
    br.position.set(G3D.BRIDGE_X + 0.3, 0, -0.18);
    group.add(br);
    for (const sy of G3D.STRING_YS) {
      const s = new THREE.Mesh(sadGeo, chromeMat);
      s.position.set(G3D.BRIDGE_X - 0.1, sy, -0.04);
      group.add(s);
    }
  } else {
    // ---- WARM ACOUSTIC DREADNOUGHT WITH ORNATE MULTI-RING ROSETTE & DEEP SOUNDHOLE ----
    const spruceTex = createSpruceWoodTex();
    texs.push(spruceTex);

    const acShape = new THREE.Shape();
    acShape.moveTo(23.8, 3.0);
    acShape.quadraticCurveTo(23.8, 6.2, 27.4, 7.2);
    acShape.quadraticCurveTo(35.8, 9.4, 46.0, 7.2);
    acShape.lineTo(46.0, -7.2);
    acShape.quadraticCurveTo(35.8, -9.4, 27.4, -7.2);
    acShape.quadraticCurveTo(23.8, -6.2, 23.8, -3.0);
    acShape.closePath();

    const hole = new THREE.Path();
    hole.absarc(G3D.SOUNDHOLE_X, 0, 3.65, 0, Math.PI * 2, true);
    acShape.holes.push(hole);

    const acGeo = new THREE.ExtrudeGeometry(acShape, {
      depth: 2.5,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 3,
      curveSegments: 36,
    });
    const pos = acGeo.attributes.position;
    const uv = acGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - 23.8) / 22.5, (pos.getY(i) + 9.4) / 18.8);
    }
    geos.push(acGeo);

    const spruceMat = new THREE.MeshPhysicalMaterial({
      map: spruceTex,
      roughness: 0.34,
      clearcoat: 0.42,
      clearcoatRoughness: 0.24,
    });
    const sideMat = new THREE.MeshStandardMaterial({ color: '#4d230d', roughness: 0.46 });
    mats.push(spruceMat, sideMat);

    const acMesh = new THREE.Mesh(acGeo, [spruceMat, sideMat]);
    acMesh.position.set(0, 0, -2.85);
    group.add(acMesh);

    // Dark recessed interior cavity
    const cavGeo = new THREE.CylinderGeometry(4.0, 4.0, 0.2, 32);
    cavGeo.rotateX(Math.PI * 0.5);
    const cavMat = new THREE.MeshBasicMaterial({ color: '#090503' });
    geos.push(cavGeo);
    mats.push(cavMat);
    const cav = new THREE.Mesh(cavGeo, cavMat);
    cav.position.set(G3D.SOUNDHOLE_X, 0, -1.6);
    group.add(cav);

    // Multi-ring Ornate Rosette (3 crisp inlaid concentric rings just like the Douyin video!)
    const ringSpecs: [number, number, string][] = [
      [3.76, 3.92, '#2d1407'],
      [3.92, 4.32, '#f4d9a6'],
      [4.32, 4.48, '#3b1b0a'],
      [4.48, 4.62, '#d8b272'],
    ];
    ringSpecs.forEach(([rIn, rOut, col]) => {
      const rg = new THREE.RingGeometry(rIn, rOut, 56);
      const rm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.32 });
      geos.push(rg);
      mats.push(rm);
      const mesh = new THREE.Mesh(rg, rm);
      mesh.position.set(G3D.SOUNDHOLE_X, 0, -0.32);
      group.add(mesh);
    });

    // Ebony Bridge + Bone Saddle + 6 Ivory Bridge Pins on right of soundhole
    const ebGeo = new THREE.BoxGeometry(2.0, 6.2, 0.4);
    const ebMat = new THREE.MeshStandardMaterial({ color: '#211008', roughness: 0.4 });
    const sadGeo = new THREE.BoxGeometry(0.24, 5.1, 0.52);
    const ivMat = new THREE.MeshStandardMaterial({ color: '#fffbf0', roughness: 0.24 });
    const pinGeo = new THREE.SphereGeometry(0.16, 12, 10);
    geos.push(ebGeo, sadGeo, pinGeo);
    mats.push(ebMat, ivMat);

    const eb = new THREE.Mesh(ebGeo, ebMat);
    eb.position.set(G3D.BRIDGE_X + 0.3, 0, -0.14);
    group.add(eb);
    const sad = new THREE.Mesh(sadGeo, ivMat);
    sad.position.set(G3D.BRIDGE_X - 0.18, 0, -0.04);
    group.add(sad);
    for (const sy of G3D.STRING_YS) {
      const pin = new THREE.Mesh(pinGeo, ivMat);
      pin.position.set(G3D.BRIDGE_X + 0.65, sy, 0.08);
      group.add(pin);
    }
  }

  // ---- 2. Rosewood Fretboard & Neck Extension spanning Nut (0) -> Soundhole Rim (28.2) ----
  const boardStart = G3D.NUT_X - 1.8;
  const boardEnd = G3D.SOUNDHOLE_X - 3.6;
  const boardLen = boardEnd - boardStart;
  const boardMidX = (boardStart + boardEnd) * 0.5;

  const boardGeo = new THREE.BoxGeometry(boardLen, G3D.NECK_TOP_Y - G3D.NECK_BOTTOM_Y, 0.36);
  geos.push(boardGeo);
  const rwMat = new THREE.MeshStandardMaterial({ map: rwTex, roughness: 0.48, metalness: 0.04 });
  mats.push(rwMat);
  const boardMesh = new THREE.Mesh(boardGeo, rwMat);
  boardMesh.position.set(boardMidX, 0, -0.18);
  group.add(boardMesh);

  // Cream Binding Top & Bottom
  const bindGeo = new THREE.BoxGeometry(boardLen, 0.11, 0.38);
  const bindMat = new THREE.MeshStandardMaterial({ color: '#ead5b4', roughness: 0.36 });
  geos.push(bindGeo);
  mats.push(bindMat);
  for (const by of [G3D.NECK_TOP_Y + 0.03, G3D.NECK_BOTTOM_Y - 0.03]) {
    const bm = new THREE.Mesh(bindGeo, bindMat);
    bm.position.set(boardMidX, by, -0.17);
    group.add(bm);
  }

  // ---- 3. 3D Brushed Nickel-Gold Fret Wires (1..15) + Carved Ivory Nut + Pearl Inlays ----
  const fretGeo = new THREE.CylinderGeometry(0.075, 0.075, G3D.NECK_TOP_Y - G3D.NECK_BOTTOM_Y, 12);
  const nickelMat = new THREE.MeshStandardMaterial({
    color: '#ebd9be',
    metalness: 0.88,
    roughness: 0.2,
  });
  const nutGeo = new THREE.BoxGeometry(0.42, G3D.NECK_TOP_Y - G3D.NECK_BOTTOM_Y + 0.08, 0.38);
  const nutMat = new THREE.MeshStandardMaterial({ color: '#fffbf2', roughness: 0.22 });
  geos.push(fretGeo, nutGeo);
  mats.push(nickelMat, nutMat);

  const nut = new THREE.Mesh(nutGeo, nutMat);
  nut.position.set(G3D.NUT_X, 0, 0.14);
  group.add(nut);

  for (let f = 1; f <= 12; f++) {
    const fw = new THREE.Mesh(fretGeo, nickelMat);
    fw.position.set(fret3DToX(f), 0, 0.04);
    group.add(fw);
  }
  // Extra decorative frets 13..15 extending toward soundhole edge
  for (let ex = 1; ex <= 3; ex++) {
    const fw = new THREE.Mesh(fretGeo, nickelMat);
    fw.position.set(G3D.NECK_END_X + ex * 1.1, 0, 0.04);
    group.add(fw);
  }

  // Mother-of-Pearl Inlays (3, 5, 7, 9, double-12)
  const inlayGeo = new THREE.CircleGeometry(0.24, 20);
  const inlayMat = new THREE.MeshBasicMaterial({ color: '#f3e8d2' });
  geos.push(inlayGeo);
  mats.push(inlayMat);
  for (const f of [3, 5, 7, 9]) {
    const dot = new THREE.Mesh(inlayGeo, inlayMat);
    dot.position.set(fret3DCenterX(f), 0, 0.012);
    group.add(dot);
  }
  for (const dy of [1.05, -1.05]) {
    const d12 = new THREE.Mesh(inlayGeo, inlayMat);
    d12.position.set(fret3DCenterX(12), dy, 0.012);
    group.add(d12);
  }

  // Luminous Active-Fret Highlight Lanes on Fretboard (1..12)
  const fretGlowMeshes: THREE.Mesh[] = [];
  for (let f = 1; f <= 12; f++) {
    const w = Math.max(0.4, fret3DToX(f) - fret3DToX(f - 1) - 0.14);
    const fgGeo = new THREE.PlaneGeometry(w, G3D.NECK_TOP_Y - G3D.NECK_BOTTOM_Y - 0.14);
    const fgMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    geos.push(fgGeo);
    mats.push(fgMat);
    const mesh = new THREE.Mesh(fgGeo, fgMat);
    mesh.position.set(fret3DCenterX(f), 0, 0.02);
    group.add(mesh);
    fretGlowMeshes.push(mesh);
  }

  // ---- 4. 6 Metallic 3D Strings + Additive Luminous Active-String Glow Sleeves! ----
  const stringMeshes: THREE.Mesh[] = [];
  const stringGlowMeshes: THREE.Mesh[] = [];
  const strSpan = G3D.BRIDGE_X - G3D.NUT_X + 2.2;
  const strMidX = (G3D.NUT_X + G3D.BRIDGE_X) * 0.5 - 0.4;

  G3D.STRING_YS.forEach((sy, sIdx) => {
    const isBass = sIdx <= 2; // 6E, 5A, 4D
    const sGeo = new THREE.CylinderGeometry(G3D.STRING_RADII[sIdx], G3D.STRING_RADII[sIdx], strSpan, 10, 1);
    sGeo.rotateZ(Math.PI * 0.5);
    const sMat = new THREE.MeshStandardMaterial({
      color: isElectric ? (isBass ? '#cbd5e1' : '#f1f5f9') : isBass ? '#e2b56e' : '#f5ece0',
      metalness: 0.86,
      roughness: 0.22,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    });
    geos.push(sGeo);
    mats.push(sMat);
    const sMesh = new THREE.Mesh(sGeo, sMat);
    sMesh.position.set(strMidX, sy, G3D.STRING_Z);
    group.add(sMesh);
    stringMeshes.push(sMesh);

    // Outer luminous glow halo sleeve (Gold for melody treble strings, Ice-Blue for bass strings!)
    const gGeo = new THREE.CylinderGeometry(G3D.STRING_RADII[sIdx] * 3.1, G3D.STRING_RADII[sIdx] * 3.1, strSpan, 8, 1);
    gGeo.rotateZ(Math.PI * 0.5);
    const gMat = new THREE.MeshBasicMaterial({
      color: isBass ? '#38bdf8' : '#fbbf24',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    geos.push(gGeo);
    mats.push(gMat);
    const gMesh = new THREE.Mesh(gGeo, gMat);
    gMesh.position.set(strMidX, sy, G3D.STRING_Z);
    group.add(gMesh);
    stringGlowMeshes.push(gMesh);
  });

  return {
    group,
    stringMeshes,
    stringGlowMeshes,
    fretGlowMeshes,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((tx) => tx.dispose());
    },
  };
}
