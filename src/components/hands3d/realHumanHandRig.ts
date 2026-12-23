import * as THREE from 'three';

export type RealFingerName =
  | 'index-finger'
  | 'middle-finger'
  | 'ring-finger'
  | 'pinky-finger'
  | 'thumb';

export type RealPoseKey = 'rest' | 'ok' | 'fistFlat' | 'fistClosed';

interface PackedBoneMeta {
  name: string;
  parent: number;
  t: [number, number, number];
  r: [number, number, number, number];
  qOK: [number, number, number, number];
  qFistFlat: [number, number, number, number];
  qFistClosed: [number, number, number, number];
  inv: number[];
}

interface PackedHandSideMeta {
  bones: PackedBoneMeta[];
  tipLens: Record<RealFingerName, number>;
  palmAnchor: [number, number, number];
  pickSeat: { pos: [number, number, number]; quat: [number, number, number, number] } | null;
  isRight: boolean;
}

interface RealHandsPackJson {
  version: number;
  scaleCm: number;
  vertexCount: number;
  indexCount: number;
  left: PackedHandSideMeta;
  right: PackedHandSideMeta;
}

export interface LoadedRealHandsPack {
  meta: RealHandsPackJson;
  bin: ArrayBuffer;
}

let _packPromise: Promise<LoadedRealHandsPack> | null = null;

/** Singleton cached loader for the 21-bone Loop-subdivided real human 3D hand pack (~205KB gzip). */
export function fetchRealHandsPack(): Promise<LoadedRealHandsPack> {
  if (!_packPromise) {
    _packPromise = Promise.all([
      fetch('/models/realpose_hands_v1.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load hand metadata (${r.status})`);
        return r.json() as Promise<RealHandsPackJson>;
      }),
      fetch('/models/realpose_hands_v1.bin').then((r) => {
        if (!r.ok) throw new Error(`Failed to load hand geometry (${r.status})`);
        return r.arrayBuffer();
      }),
    ]).then(([meta, bin]) => ({ meta, bin }));
  }
  return _packPromise;
}

/** Decode quantized binary skin mesh into a Three.js SkinnedMesh BufferGeometry (mirrors X cleanly for right hand). */
function buildSkinnedHandGeo(
  bin: ArrayBuffer,
  vertexCount: number,
  indexCount: number,
  mirrorX: boolean
): THREE.BufferGeometry {
  let byteOff = 0;

  const posSrc = new Float32Array(bin, byteOff, vertexCount * 3);
  byteOff += vertexCount * 3 * 4;
  const posArr = new Float32Array(posSrc);

  const normSrc = new Int8Array(bin, byteOff, vertexCount * 3);
  byteOff += vertexCount * 3;
  const normArr = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount * 3; i++) {
    normArr[i] = normSrc[i] / 127.0;
  }

  const jIdxSrc = new Uint8Array(bin, byteOff, vertexCount * 4);
  byteOff += vertexCount * 4;
  const jIdxU16 = new Uint16Array(vertexCount * 4);
  for (let i = 0; i < vertexCount * 4; i++) {
    jIdxU16[i] = jIdxSrc[i];
  }

  const jWtSrc = new Uint8Array(bin, byteOff, vertexCount * 4);
  byteOff += vertexCount * 4;
  const jWtArr = new Float32Array(vertexCount * 4);
  for (let v = 0; v < vertexCount; v++) {
    const b = v * 4;
    const sum = jWtSrc[b] + jWtSrc[b + 1] + jWtSrc[b + 2] + jWtSrc[b + 3] || 255;
    jWtArr[b] = jWtSrc[b] / sum;
    jWtArr[b + 1] = jWtSrc[b + 1] / sum;
    jWtArr[b + 2] = jWtSrc[b + 2] / sum;
    jWtArr[b + 3] = jWtSrc[b + 3] / sum;
  }

  // Copy into freshly aligned ArrayBuffer so odd vertexCount*3 Int8 normals NEVER trigger Uint16Array alignment RangeError!
  const idxBuf = bin.slice(byteOff, byteOff + indexCount * 2);
  const idxArr = new Uint16Array(idxBuf);

  if (mirrorX) {
    for (let v = 0; v < vertexCount; v++) {
      posArr[v * 3] = -posArr[v * 3];
      normArr[v * 3] = -normArr[v * 3];
    }
    for (let t = 0; t < indexCount; t += 3) {
      const tmp = idxArr[t + 1];
      idxArr[t + 1] = idxArr[t + 2];
      idxArr[t + 2] = tmp;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(jIdxU16, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(jWtArr, 4));
  geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
  return geo;
}

/**
 * S2EP06 2-Pass Depth-Prepass Crystal-Transparent Sculpted Human Hand Materials:
 * - Pass 1 (renderOrder=10): Skinned depth prepass with smooth wrist fade discard -> ZERO messy overlapping internal fingers!
 * - Pass 2 (renderOrder=11): Silky translucent quartz interior (14% alpha) + razor-sharp Fresnel contour rim (86% alpha)!
 */
export interface CrystalContourMaterials {
  depthPrepassMat: THREE.ShaderMaterial;
  skinContourMat: THREE.ShaderMaterial;
  dispose: () => void;
}

export function createCrystalContourMaterials(): CrystalContourMaterials {
  const depthPrepassMat = new THREE.ShaderMaterial({
    uniforms: {
      uWristFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying float vModelY;
      void main() {
        vModelY = position.y;
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWristFade;
      varying float vModelY;
      void main() {
        float wf = mix(1.0, smoothstep(0.18, 2.35, vModelY), uWristFade);
        if (wf < 0.04) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      }
    `,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    side: THREE.FrontSide,
  });

  const skinContourMat = new THREE.ShaderMaterial({
    uniforms: {
      uFillColor: { value: new THREE.Color('#dcebfb') },
      uRimColor: { value: new THREE.Color('#f7fbff') },
      uCenterAlpha: { value: 0.14 },
      uRimAlpha: { value: 0.86 },
      uRimPower: { value: 2.0 },
      uWristFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vViewNorm;
      varying vec3 vViewPos;
      varying float vModelY;
      void main() {
        vModelY = position.y;
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        vViewPos = -mvPosition.xyz;
        vViewNorm = normalize(transformedNormal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFillColor;
      uniform vec3 uRimColor;
      uniform float uCenterAlpha;
      uniform float uRimAlpha;
      uniform float uRimPower;
      uniform float uWristFade;
      varying vec3 vViewNorm;
      varying vec3 vViewPos;
      varying float vModelY;
      void main() {
        float wf = mix(1.0, smoothstep(0.18, 2.35, vModelY), uWristFade);
        if (wf < 0.01) discard;
        vec3 N = normalize(vViewNorm);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uRimPower);
        float crispEdge = smoothstep(0.62, 0.93, 1.0 - ndotv);
        vec3 L1 = normalize(vec3(0.32, 0.74, 0.58));
        vec3 L2 = normalize(vec3(-0.52, -0.22, 0.82));
        float diff = 0.56 + 0.44 * clamp(dot(N, L1) * 0.75 + dot(N, L2) * 0.25, -0.3, 1.0);
        float spec = pow(max(dot(reflect(-L1, N), V), 0.0), 30.0) * 0.22;
        vec3 col = mix(uFillColor * diff, uRimColor, clamp(fresnel * 1.05 + crispEdge * 0.75, 0.0, 1.0));
        col += uRimColor * (crispEdge * 0.26 + spec);
        float alpha = clamp(uCenterAlpha * diff + uRimAlpha * fresnel + 0.26 * crispEdge + spec * 0.26, 0.05, 0.88) * wf;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  return {
    depthPrepassMat,
    skinContourMat,
    dispose: () => {
      depthPrepassMat.dispose();
      skinContourMat.dispose();
    },
  };
}

/** Build radial soft LED bloom texture once for 3D glowing fretboard LED lamps. */
function makeLedGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
  g.addColorStop(0.52, 'rgba(255, 255, 255, 0.28)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface FretLedAssembly {
  grp: THREE.Group;
  glowPlane: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  bulbMat: THREE.MeshBasicMaterial;
  capMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  setColorHex: (hex: string) => void;
  setPower: (power: number, pulse: number) => void;
  dispose: () => void;
}

/**
 * S2EP06 V21.2 3D Glowing Fretboard LED Lamp:
 * Soft fretboard bloom + vivid finger-colored ring + bright white 3D LED dome bulb + subtle upright 45° beacon.
 */
export function createFretLedAssembly(sharedGlowTex: THREE.CanvasTexture): FretLedAssembly {
  const grp = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const glowGeo = new THREE.PlaneGeometry(3.4, 3.4);
  const glowMat = new THREE.MeshBasicMaterial({
    map: sharedGlowTex,
    color: '#fbbf24',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glowPlane = new THREE.Mesh(glowGeo, glowMat);
  glowPlane.position.z = 0.03;
  glowPlane.renderOrder = 6;
  grp.add(glowPlane);

  const ringGeo = new THREE.RingGeometry(0.32, 0.56, 36);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
    depthTest: true,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.z = 0.045;
  ringMesh.renderOrder = 6;
  grp.add(ringMesh);

  const bulbGeo = new THREE.SphereGeometry(0.28, 18, 12);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: '#fffdf2',
    transparent: true,
    opacity: 0.96,
    depthTest: true,
    depthWrite: false,
  });
  const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
  bulbMesh.scale.set(1.0, 1.0, 0.7);
  bulbMesh.position.z = 0.075;
  bulbMesh.renderOrder = 6;
  grp.add(bulbMesh);

  const capGeo = new THREE.SphereGeometry(0.43, 18, 12);
  const capMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.scale.set(1.0, 1.0, 0.56);
  capMesh.position.z = 0.068;
  capMesh.renderOrder = 6;
  grp.add(capMesh);

  const beamGeo = new THREE.CylinderGeometry(0.52, 0.25, 1.15, 20, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.rotation.x = Math.PI * 0.5;
  beamMesh.position.z = 0.62;
  beamMesh.renderOrder = 6;
  grp.add(beamMesh);

  geos.push(glowGeo, ringGeo, bulbGeo, capGeo, beamGeo);
  mats.push(glowMat, ringMat, bulbMat, capMat, beamMat);
  grp.visible = false;

  return {
    grp,
    glowPlane,
    glowMat,
    ringMesh,
    ringMat,
    bulbMat,
    capMat,
    beamMat,
    setColorHex: (hex: string) => {
      glowMat.color.set(hex);
      ringMat.color.set(hex);
      capMat.color.set(hex);
      beamMat.color.set(hex);
    },
    setPower: (power: number, pulse: number) => {
      glowMat.opacity = 0.88 * power;
      glowPlane.scale.set(pulse * 1.05, pulse * 1.05, 1);
      ringMat.opacity = 0.96 * power;
      ringMesh.scale.set(pulse, pulse, 1);
      bulbMat.opacity = 0.96 * power;
      capMat.opacity = 0.85 * power;
      beamMat.opacity = 0.22 * power;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function createSharedLedGlowTexture(): THREE.CanvasTexture {
  return makeLedGlowTexture();
}

/** Procedural coral-amber pearloid tortoiseshell 351 guitar pick texture (matches S2EP06 D02/D03!). */
function makePickPearloidTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 256, 256);
  bg.addColorStop(0, '#ff6b3d');
  bg.addColorStop(0.5, '#e6331a');
  bg.addColorStop(1, '#9c160a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 38; i++) {
    const x = ((i * 73) % 240) + 8;
    const y = ((i * 119) % 240) + 8;
    const rx = 14 + (i % 5) * 9;
    const ry = 8 + (i % 4) * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i * 0.7) % Math.PI);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 224, 178, 0.32)' : 'rgba(92, 12, 6, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Authentic sculpted 351 Pearloid-Coral Guitar Pick (Tip at LOCAL (0,0,0), body along +Y). */
export function build351PearloidPick(): { mesh: THREE.Mesh; dispose: () => void } {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.5, 0.56, 1.14, 1.48, 1.14, 2.1);
  sh.bezierCurveTo(1.14, 2.68, 0.62, 2.88, 0.0, 2.88);
  sh.bezierCurveTo(-0.62, 2.88, -1.14, 2.68, -1.14, 2.1);
  sh.bezierCurveTo(-1.14, 1.48, -0.5, 0.56, 0, 0);
  sh.closePath();

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -0.05);
  const pa = geo.attributes.position;
  const uvs = new Float32Array(pa.count * 2);
  for (let i = 0; i < pa.count; i++) {
    uvs[i * 2] = THREE.MathUtils.clamp((pa.getX(i) + 1.2) / 2.4, 0, 1);
    uvs[i * 2 + 1] = THREE.MathUtils.clamp(pa.getY(i) / 2.95, 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const tex = makePickPearloidTexture();
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    color: '#ff9666',
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: new THREE.Color('#9a280a'),
    emissiveIntensity: 0.22,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // Render opaque glossy 351 pick BEFORE transparent crystal hands (renderOrder=10/11) so it shines clearly inside fingers!
  mesh.renderOrder = 5;
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      tex.dispose();
      mat.dispose();
    },
  };
}

/** Construct orthonormal quaternion aligning local -Z along `fingerDir` and local +Y along `dorsalDir`. */
export function basisQuatFromBoneDir(
  fingerDir: THREE.Vector3,
  dorsalDir: THREE.Vector3,
  out = new THREE.Quaternion()
): THREE.Quaternion {
  const z = fingerDir.clone().normalize().negate();
  const y = dorsalDir
    .clone()
    .addScaledVector(z, -dorsalDir.dot(z))
    .normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

export interface RealHumanHandRig {
  root: THREE.Group;
  modelPivot: THREE.Group;
  depthMesh: THREE.SkinnedMesh;
  skinMesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  byName: Record<string, THREE.Bone>;
  poseData: Record<string, Record<RealPoseKey, THREE.Quaternion>>;
  tipMarkers: Record<RealFingerName, THREE.Object3D>;
  pickMesh?: THREE.Mesh;
  isRight: boolean;
  lastTips: Partial<Record<RealFingerName, THREE.Vector3>>;
  dispose: () => void;
}

export function createRealHumanHandRig(
  pack: LoadedRealHandsPack,
  side: 'left' | 'right',
  mats: CrystalContourMaterials
): RealHumanHandRig {
  const isRight = side === 'right';
  const sideMeta = isRight ? pack.meta.right : pack.meta.left;
  const skinGeo = buildSkinnedHandGeo(
    pack.bin,
    pack.meta.vertexCount,
    pack.meta.indexCount,
    isRight
  );

  const root = new THREE.Group();
  const modelPivot = new THREE.Group();
  // Pivot so palm center (midd_prox rest) sits at local (0,0,0) with fingers along -Z and dorsal along +Y!
  const qPalmRest = basisQuatFromBoneDir(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
  const qPalmRestInv = qPalmRest.clone().invert();
  const pAnchor = new THREE.Vector3(sideMeta.palmAnchor[0], sideMeta.palmAnchor[1], sideMeta.palmAnchor[2]);
  modelPivot.quaternion.copy(qPalmRestInv);
  modelPivot.position.copy(pAnchor).negate().applyQuaternion(qPalmRestInv);
  root.add(modelPivot);

  const bones: THREE.Bone[] = [];
  const boneInverses: THREE.Matrix4[] = [];
  const byName: Record<string, THREE.Bone> = {};
  const poseData: Record<string, Record<RealPoseKey, THREE.Quaternion>> = {};

  for (const bm of sideMeta.bones) {
    const b = new THREE.Bone();
    b.name = bm.name;
    b.position.set(bm.t[0], bm.t[1], bm.t[2]);
    b.quaternion.set(bm.r[0], bm.r[1], bm.r[2], bm.r[3]);
    bones.push(b);
    byName[bm.name] = b;
    poseData[bm.name] = {
      rest: new THREE.Quaternion(bm.r[0], bm.r[1], bm.r[2], bm.r[3]),
      ok: new THREE.Quaternion(bm.qOK[0], bm.qOK[1], bm.qOK[2], bm.qOK[3]),
      fistFlat: new THREE.Quaternion(bm.qFistFlat[0], bm.qFistFlat[1], bm.qFistFlat[2], bm.qFistFlat[3]),
      fistClosed: new THREE.Quaternion(bm.qFistClosed[0], bm.qFistClosed[1], bm.qFistClosed[2], bm.qFistClosed[3]),
    };
    boneInverses.push(new THREE.Matrix4().fromArray(bm.inv));
  }

  for (let ji = 0; ji < sideMeta.bones.length; ji++) {
    const pIdx = sideMeta.bones[ji].parent;
    if (pIdx >= 0) bones[pIdx].add(bones[ji]);
    else modelPivot.add(bones[ji]);
  }

  // Virtual fingertip pad locators directly on distal phalanx bones
  const tipMarkers = {} as Record<RealFingerName, THREE.Object3D>;
  const tipPairs: [RealFingerName, string][] = [
    ['index-finger', 'index-finger-phalanx-distal'],
    ['middle-finger', 'middle-finger-phalanx-distal'],
    ['ring-finger', 'ring-finger-phalanx-distal'],
    ['pinky-finger', 'pinky-finger-phalanx-distal'],
    ['thumb', 'thumb-phalanx-distal'],
  ];
  for (const [fn, bn] of tipPairs) {
    const mk = new THREE.Object3D();
    const tLen = sideMeta.tipLens[fn];
    mk.position.set(fn === 'thumb' ? -0.32 : -0.34, tLen * 0.9, 0.0);
    byName[bn].add(mk);
    tipMarkers[fn] = mk;
  }

  const skeleton = new THREE.Skeleton(bones, boneInverses);

  const depthMesh = new THREE.SkinnedMesh(skinGeo, mats.depthPrepassMat);
  depthMesh.frustumCulled = false;
  depthMesh.renderOrder = 10;
  modelPivot.add(depthMesh);

  const skinMesh = new THREE.SkinnedMesh(skinGeo, mats.skinContourMat);
  skinMesh.frustumCulled = false;
  skinMesh.renderOrder = 11;
  modelPivot.add(skinMesh);

  root.updateMatrixWorld(true);
  depthMesh.bind(skeleton, new THREE.Matrix4());
  skinMesh.bind(skeleton, new THREE.Matrix4());
  for (let ji = 0; ji < boneInverses.length; ji++) {
    skeleton.boneInverses[ji].copy(boneInverses[ji]);
  }

  let pickMesh: THREE.Mesh | undefined;
  let pickDispose: (() => void) | undefined;
  if (isRight && sideMeta.pickSeat) {
    const built = build351PearloidPick();
    pickMesh = built.mesh;
    pickDispose = built.dispose;
    pickMesh.position.set(sideMeta.pickSeat.pos[0], sideMeta.pickSeat.pos[1], sideMeta.pickSeat.pos[2]);
    pickMesh.quaternion.set(
      sideMeta.pickSeat.quat[0],
      sideMeta.pickSeat.quat[1],
      sideMeta.pickSeat.quat[2],
      sideMeta.pickSeat.quat[3]
    );
    pickMesh.scale.set(0.76, 0.74, 1.0);
    modelPivot.add(pickMesh);
  }

  return {
    root,
    modelPivot,
    depthMesh,
    skinMesh,
    bones,
    byName,
    poseData,
    tipMarkers,
    pickMesh,
    isRight,
    lastTips: {},
    dispose: () => {
      skinGeo.dispose();
      pickDispose?.();
    },
  };
}

// =====================================================================
// 4-DOF HEALTHY ANATOMICAL FK SOLVER (ZERO BROKEN JOINTS / ZERO SPIDER CLAWS!)
// =====================================================================
const _tmpQ = new THREE.Quaternion();
const _tmpV = new THREE.Vector3();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

export interface HealthyFKPose {
  wM: number;
  wP: number;
  wD: number;
  sp: number;
}

export function setBoneBlend(
  hand: RealHumanHandRig,
  bn: string,
  poseKeyA: RealPoseKey,
  poseKeyB: RealPoseKey,
  t: number,
  extraRotX = 0,
  extraRotZ = 0
): void {
  const b = hand.byName[bn];
  const pd = hand.poseData[bn];
  if (!b || !pd) return;
  b.quaternion.copy(pd[poseKeyA]).slerp(pd[poseKeyB], THREE.MathUtils.clamp(t, 0, 1));
  if (Math.abs(extraRotX) > 1e-4) {
    _tmpQ.setFromAxisAngle(_axisX, extraRotX);
    b.quaternion.multiply(_tmpQ);
  }
  if (Math.abs(extraRotZ) > 1e-4) {
    _tmpQ.setFromAxisAngle(_axisZ, extraRotZ);
    b.quaternion.multiply(_tmpQ);
  }
}

export function setFingerHealthyFK(
  hand: RealHumanHandRig,
  fn: Exclude<RealFingerName, 'thumb'>,
  wMcp: number,
  wPip: number,
  wDip: number,
  spreadX = 0
): void {
  setBoneBlend(hand, `${fn}-phalanx-proximal`, 'rest', 'fistFlat', wMcp, spreadX);
  setBoneBlend(hand, `${fn}-phalanx-intermediate`, 'rest', 'fistFlat', wPip);
  setBoneBlend(hand, `${fn}-phalanx-distal`, 'rest', 'fistFlat', wDip);
}

/**
 * Fast 4-DOF coordinate-descent healthy anatomical FK solver (strictly constrained inside human joint limits).
 * Warm-starting from previous frame's HealthyFKPose converges in <0.12ms at 60fps!
 */
export function solveFingerHealthyFK(
  hand: RealHumanHandRig,
  fn: Exclude<RealFingerName, 'thumb'>,
  targetWorld: THREE.Vector3,
  init: HealthyFKPose = { wM: 0.36, wP: 0.72, wD: 0.56, sp: 0 },
  isBarre = false,
  fastWarmStart = false
): HealthyFKPose {
  let wM = init.wM;
  let wP = init.wP;
  let wD = init.wD;
  let sp = init.sp;

  const mcpMin = isBarre ? 0.06 : 0.08;
  const mcpMax = isBarre ? 0.65 : 0.9;
  const pipMin = isBarre ? 0.04 : 0.14;
  const pipMax = isBarre ? 0.35 : 0.94;
  const dipMin = isBarre ? 0.04 : 0.12;
  const dipMax = isBarre ? 0.32 : 0.84;

  const mk = hand.tipMarkers[fn];
  const proxBone = hand.byName[`${fn}-phalanx-proximal`];

  const evalDist = () => {
    setFingerHealthyFK(hand, fn, wM, wP, wD, sp);
    proxBone.updateMatrixWorld(true);
    mk.getWorldPosition(_tmpV);
    return _tmpV.distanceToSquared(targetWorld);
  };

  let best = evalDist();
  const steps = fastWarmStart ? [0.09, 0.035, 0.014] : [0.16, 0.08, 0.036, 0.015];

  for (const stp of steps) {
    // 1. MCP lateral spread (±14° max)
    for (const dir of [-1, 1]) {
      const cand = THREE.MathUtils.clamp(sp + dir * stp * 0.75, -0.24, 0.24);
      const old = sp;
      sp = cand;
      const d = evalDist();
      if (d < best) {
        best = d;
        break;
      } else {
        sp = old;
      }
    }
    // 2. MCP flexion
    for (const dir of [-1, 1]) {
      const cand = THREE.MathUtils.clamp(wM + dir * stp, mcpMin, mcpMax);
      const old = wM;
      wM = cand;
      const d = evalDist();
      if (d < best) {
        best = d;
        break;
      } else {
        wM = old;
      }
    }
    // 3. PIP flexion
    for (const dir of [-1, 1]) {
      const cand = THREE.MathUtils.clamp(wP + dir * stp, pipMin, pipMax);
      const old = wP;
      wP = cand;
      const d = evalDist();
      if (d < best) {
        best = d;
        break;
      } else {
        wP = old;
      }
    }
    // 4. DIP flexion
    for (const dir of [-1, 1]) {
      const cand = THREE.MathUtils.clamp(wD + dir * stp, dipMin, dipMax);
      const old = wD;
      wD = cand;
      const d = evalDist();
      if (d < best) {
        best = d;
        break;
      } else {
        wD = old;
      }
    }
  }

  setFingerHealthyFK(hand, fn, wM, wP, wD, sp);
  proxBone.updateMatrixWorld(true);
  mk.getWorldPosition(_tmpV);
  hand.lastTips[fn] = _tmpV.clone();
  return { wM, wP, wD, sp };
}
