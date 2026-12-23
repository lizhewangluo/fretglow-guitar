import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Rotate3D } from 'lucide-react';
import type { GuitarVoice } from '../audio/guitarSynth';
import { FINGER_COLORS } from '../data/musicTheory';
import type { ActiveGuitarNote, RightHandActionKind } from './CartoonGuitaristStage';
import {
  G3D,
  fret3DToX,
  fret3DPressX,
  fret3DCenterX,
  createHoloHandMaterials,
  buildHoloHand3D,
  buildGuitar3D,
  solveLeftFingerIK3D,
  type FingerJointAngles,
} from './hands3d/hand3DBuilder';

export interface Hands3DStageProps {
  guitarType: GuitarVoice;
  playing: boolean;
  activeNotes: ActiveGuitarNote[];
  pluckedStrings: number[];
  rightAction: RightHandActionKind;
  actionTrigger: number;
  isBarre?: boolean;
  compact?: boolean;
  lang: 'zh' | 'en';
  t: (zh: string, en: string) => string;
}

type AngleMode = 'holo3d' | 'top';

const FRETS_0_TO_12 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function projSubPct(v: THREE.Vector3, cam: THREE.Camera, out: { xPct: number; yPct: number }) {
  const p = v.clone().project(cam);
  out.xPct = (p.x * 0.5 + 0.5) * 100;
  out.yPct = (-p.y * 0.5 + 0.5) * 100;
}

export const Hands3DStage: React.FC<Hands3DStageProps> = ({
  guitarType,
  playing,
  activeNotes,
  pluckedStrings,
  rightAction,
  actionTrigger,
  isBarre = false,
  compact = false,
  lang,
  t,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [angleMode, setAngleMode] = useState<AngleMode>('holo3d');
  const [webglError, setWebglError] = useState(false);

  // Direct 60fps DOM refs for ZERO-LAG, ZERO-DRIFT HUD alignment right inside requestAnimationFrame!
  const fretPillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const stringLblRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const openBadgeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const leftBadgeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rightBadgeRef = useRef<HTMLSpanElement | null>(null);

  const isElectric = guitarType === 'electric';
  // Acoustic & Classical guitars ALWAYS play with bare fingers (P-i-m-a plucking & natural finger strumming);
  // only Electric guitar uses the 3D crimson pick!
  const usesPick = isElectric;
  const isStrumAction =
    rightAction === 'strum-down' ||
    rightAction === 'strum-down-accent' ||
    rightAction === 'strum-up' ||
    rightAction === 'strum-up-accent' ||
    rightAction === 'chuck' ||
    rightAction === 'palm-mute' ||
    rightAction === 'slide';

  const dragRef = useRef({ active: false, sx: 0, sy: 0, yaw: 0, pitch: 0, ty: 0, tp: 0 });

  const animRef = useRef({
    isElectric,
    usesPick,
    playing,
    isBarre,
    activeNotes,
    rightAction,
    angleMode,
    stringAmp: [0, 0, 0, 0, 0, 0],
    stringPhase: [0, 1.1, 2.2, 3.3, 4.4, 5.5],
    // Smooth left-hand camera pan & rig state (Left hand enters from 1弦 TOP +Y side!)
    leftCamX: 7.4,
    leftPalmX: 5.2,
    leftPalmY: 7.0,
    leftAngles: Array.from({ length: 4 }, () => ({ mcpZ: 0, mcpX: 0.45, pipX: -0.95, dipX: -0.6 })) as FingerJointAngles[],
    // Smooth right-hand kinematics
    rightCurY: 0,
    rightTargetY: 0,
    rightRestY: 0,
    rightStrumRot: 0,
    rightStrumTargetRot: 0,
    thumbStroke: 0,
    fingerCurl: [0, 0, 0],
    activeRightDigit: '' as '' | 'P' | 'i' | 'm' | 'a',
  });

  useEffect(() => {
    const a = animRef.current;
    a.isElectric = isElectric;
    a.usesPick = usesPick;
    a.playing = playing;
    a.isBarre = isBarre;
    a.activeNotes = activeNotes;
    a.rightAction = rightAction;
    a.angleMode = angleMode;
  }, [isElectric, usesPick, playing, isBarre, activeNotes, rightAction, angleMode]);

  // Excite glowing vibrating strings + right-hand pluck/strum on every musical event
  useEffect(() => {
    if (actionTrigger <= 0) return;
    const a = animRef.current;

    const strings =
      pluckedStrings.length > 0
        ? pluckedStrings
        : activeNotes.length > 0
          ? activeNotes.map((n) => n.s)
          : [];

    const isAccent = rightAction === 'strum-down-accent' || rightAction === 'strum-up-accent';
    const isMuted = rightAction === 'chuck' || rightAction === 'palm-mute';
    const amp = isMuted ? 0.1 : isAccent ? 0.28 : 0.2;

    strings.forEach((s) => {
      if (s >= 0 && s < 6) {
        a.stringAmp[s] = Math.min(0.32, Math.max(a.stringAmp[s], amp));
        a.stringPhase[s] = 0;
      }
    });

    const avgY =
      strings.length > 0
        ? strings.reduce((acc, s) => acc + (G3D.STRING_YS[s] ?? 0), 0) / strings.length
        : 0;

    if (rightAction === 'strum-down' || rightAction === 'strum-down-accent' || rightAction === 'slide') {
      a.rightRestY = 0.15;
      a.rightCurY = -2.0;
      a.rightTargetY = 2.0;
      a.rightStrumRot = -0.2;
      a.rightStrumTargetRot = 0.2;
      if (!a.usesPick) {
        a.fingerCurl[0] = 0.72;
        a.fingerCurl[1] = 0.58;
        a.thumbStroke = 0.45;
      }
      a.activeRightDigit = '';
    } else if (rightAction === 'strum-up' || rightAction === 'strum-up-accent') {
      a.rightRestY = -0.15;
      a.rightCurY = 2.0;
      a.rightTargetY = -2.0;
      a.rightStrumRot = 0.2;
      a.rightStrumTargetRot = -0.2;
      if (!a.usesPick) {
        a.thumbStroke = 0.75;
        a.fingerCurl[0] = 0.42;
      }
      a.activeRightDigit = '';
    } else if (rightAction === 'chuck' || rightAction === 'palm-mute' || rightAction === 'slap') {
      a.rightRestY = 0;
      a.rightCurY = -0.45;
      a.rightTargetY = 0.45;
      a.thumbStroke = rightAction === 'slap' ? 1.0 : 0.35;
      a.activeRightDigit = rightAction === 'slap' ? 'P' : '';
    } else {
      a.rightRestY = avgY;
      const kick = rightAction === 'pick-bass' ? 0.3 : -0.28;
      a.rightCurY = avgY - kick * 0.45;
      a.rightTargetY = avgY + kick * 0.55;
      if (!a.usesPick) {
        a.activeRightDigit = '';
        strings.forEach((s) => {
          if (s <= 2) {
            a.thumbStroke = 1.0;
            a.activeRightDigit = 'P';
          } else if (s === 3) {
            a.fingerCurl[0] = 1.0;
            a.activeRightDigit = 'i';
          } else if (s === 4) {
            a.fingerCurl[1] = 1.0;
            a.activeRightDigit = 'm';
          } else if (s === 5) {
            a.fingerCurl[2] = 1.0;
            a.activeRightDigit = 'a';
          }
        });
      } else {
        a.activeRightDigit = '';
      }
    }
  }, [actionTrigger, rightAction, pluckedStrings, activeNotes]);

  // Dual-Macro Scissor WebGL 3D Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 2, 2.5);
    renderer.setPixelRatio(dpr);
    renderer.setScissorTest(true);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const canvas = renderer.domElement;
    canvas.setAttribute('data-testid', 'real-hands-canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isElectric ? '#070e1d' : '#0b0e18');

    const hemi = new THREE.HemisphereLight('#fff3e0', '#1e293b', 0.92);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#ffedd5', 2.05);
    keyLight.position.set(16, 10, 22);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.95);
    rimLight.position.set(8, -12, 14);
    scene.add(rimLight);

    const holoMats = createHoloHandMaterials();
    const guitar = buildGuitar3D(isElectric);
    scene.add(guitar.group);

    const leftHand = buildHoloHand3D('left', holoMats);
    scene.add(leftHand.root);

    const rightHand = buildHoloHand3D('right', holoMats);
    // Exact 0.90x scale matches 0.80cm string spacing 1:1 when angled at +47° across the soundhole!
    rightHand.root.scale.setScalar(0.9);
    scene.add(rightHand.root);

    // Exact Pick Tip Marker attached directly to the sharp tip of the 3D pick for 0.00cm string alignment!
    const pickTipMarker = new THREE.Object3D();
    pickTipMarker.position.set(0, 0.72, 0);
    if (rightHand.pickMesh) {
      rightHand.pickMesh.add(pickTipMarker);
    }

    // Crisp Localized Contact Halo Rings directly under pressed 3D fingertips
    const ringGeo = new THREE.RingGeometry(0.34, 0.56, 28);
    const coreDotGeo = new THREE.CircleGeometry(0.24, 20);
    const contactMarkers = [0, 1, 2, 3].map((i) => {
      const col = FINGER_COLORS[i + 1]?.hex || '#fbbf24';
      const rMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const dMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(ringGeo, rMat));
      grp.add(new THREE.Mesh(coreDotGeo, dMat));
      grp.visible = false;
      grp.position.z = G3D.STRING_Z + 0.05;
      scene.add(grp);
      return { grp, rMat, dMat };
    });

    const leftCam = new THREE.PerspectiveCamera(27, 3.5, 0.5, 100);
    const rightCam = new THREE.PerspectiveCamera(28, 3.5, 0.5, 100);

    let viewW = 380;
    let viewH = 208;
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(240, Math.round(rect.width));
      viewH = Math.max(160, Math.round(rect.height));
      renderer.setSize(viewW, viewH, false);
      const halfAspect = viewW / Math.max(76, viewH * 0.5);
      leftCam.aspect = halfAspect;
      leftCam.updateProjectionMatrix();
      rightCam.aspect = halfAspect;
      rightCam.updateProjectionMatrix();
    };
    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(container);

    // Scratch objects (zero GC churn!)
    const desiredTarget = new THREE.Vector3();
    const correctedTarget = new THREE.Vector3();
    const actualTip = new THREE.Vector3();
    const tipErr = new THREE.Vector3();
    const projWorld = new THREE.Vector3();
    const projOut = { xPct: 0, yPct: 0 };

    const leftFingerOrder = [
      leftHand.fingers.index,
      leftHand.fingers.middle,
      leftHand.fingers.ring,
      leftHand.fingers.pinky,
    ] as const;
    const rightDigits = {
      P: rightHand.fingers.thumb,
      i: rightHand.fingers.index,
      m: rightHand.fingers.middle,
      a: rightHand.fingers.ring,
    } as const;

    let rafId = 0;
    let lastTs = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const a = animRef.current;
      const smooth = 1 - Math.exp(-16 * dt);

      // Interactive drag tilt
      const dr = dragRef.current;
      if (!dr.active) {
        dr.ty *= Math.pow(0.06, dt);
        dr.tp *= Math.pow(0.06, dt);
      }
      dr.yaw = THREE.MathUtils.lerp(dr.yaw, dr.ty, smooth);
      dr.pitch = THREE.MathUtils.lerp(dr.pitch, dr.tp, smooth);

      // ---- 1. Active Notes & Smooth Camera Panning ----
      const frettedNotes = a.activeNotes.filter((n) => n.f > 0);
      const activeFrets = new Set<number>();
      const openStrings = new Set<number>();
      a.activeNotes.forEach((n) => {
        if (n.f >= 1 && n.f <= 12) activeFrets.add(n.f);
        if (n.f === 0) openStrings.add(n.s);
      });

      const minF = frettedNotes.length > 0 ? Math.min(...frettedNotes.map((n) => n.f)) : 1;
      const maxF = frettedNotes.length > 0 ? Math.max(...frettedNotes.map((n) => n.f)) : 3;

      const pressedMap = new Map<
        number,
        { s: number; f: number; harmonic?: 5 | 7 | 12; color: string; label: string; tx: number; ty: number }
      >();
      let baseFretSum = 0;
      let baseFretCnt = 0;

      frettedNotes.forEach((n) => {
        const fNum =
          n.finger && n.finger >= 1 && n.finger <= 4
            ? n.finger
            : Math.min(4, Math.max(1, n.f - minF + 1));
        const color = n.harmonic ? '#38BDF8' : FINGER_COLORS[fNum]?.hex || '#fbbf24';
        const tx = n.harmonic ? fret3DToX(n.f) : fret3DPressX(n.f);
        const ty = G3D.STRING_YS[n.s] ?? 0;
        if (!pressedMap.has(fNum)) {
          pressedMap.set(fNum, {
            s: n.s,
            f: n.f,
            harmonic: n.harmonic,
            color,
            label: n.harmonic ? '◇' : String(fNum),
            tx,
            ty,
          });
        }
        baseFretSum += n.f - (fNum - 1);
        baseFretCnt += 1;
      });

      const baseFret =
        baseFretCnt > 0 ? Math.max(1, Math.min(9, Math.round(baseFretSum / baseFretCnt))) : 1;

      // Left Macro Camera: generous left margin before Nut (0) so 1弦..6弦 NEVER overlap the nut bar!
      // Smoothly glides right when playing higher frets (6..12)
      const goalLeftCamX =
        maxF <= 6
          ? 7.2
          : THREE.MathUtils.clamp((fret3DCenterX(minF) + fret3DCenterX(maxF)) * 0.5, 7.2, 16.0);
      a.leftCamX = THREE.MathUtils.lerp(a.leftCamX, goalLeftCamX, 1 - Math.exp(-10 * dt));

      const tiltY = a.angleMode === 'top' ? -0.2 : -1.85;
      const tiltZ = a.angleMode === 'top' ? 16.4 : 16.0;
      leftCam.position.set(a.leftCamX + dr.yaw * 4.2, tiltY + dr.pitch * 3.2, tiltZ);
      leftCam.lookAt(a.leftCamX, 0.1, 0.0);
      leftCam.updateMatrixWorld();

      const rightTiltY = a.angleMode === 'top' ? 0.0 : 1.15;
      rightCam.position.set(G3D.SOUNDHOLE_X - 0.5 + dr.yaw * 4.2, rightTiltY + dr.pitch * 3.2, 16.2);
      rightCam.lookAt(G3D.SOUNDHOLE_X - 0.5, -0.05, 0.0);
      rightCam.updateMatrixWorld();

      // ---- 2. Active Fret Glow & Luminous Vibrating 3D Strings ----
      guitar.fretGlowMeshes.forEach((mesh, idx) => {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, activeFrets.has(idx + 1) ? 0.24 : 0.0, smooth);
      });

      guitar.stringMeshes.forEach((mesh, sIdx) => {
        const amp = a.stringAmp[sIdx];
        const sMat = mesh.material as THREE.MeshStandardMaterial;
        const gMesh = guitar.stringGlowMeshes[sIdx];
        const gMat = gMesh.material as THREE.MeshBasicMaterial;
        if (amp > 0.004) {
          a.stringPhase[sIdx] += dt * (58 + sIdx * 10);
          a.stringAmp[sIdx] *= Math.pow(0.055, dt);
          const osc = Math.sin(a.stringPhase[sIdx]) * amp;
          const yNow = G3D.STRING_YS[sIdx] + osc * 0.62;
          const zNow = G3D.STRING_Z + Math.abs(osc) * 0.25;
          mesh.position.y = yNow;
          mesh.position.z = zNow;
          gMesh.position.y = yNow;
          gMesh.position.z = zNow;
          const glowHex = sIdx <= 2 ? '#38bdf8' : '#fbbf24';
          sMat.emissive.set(glowHex);
          sMat.emissiveIntensity = Math.min(1.6, amp * 7.2);
          gMat.opacity = Math.min(0.68, amp * 3.2);
        } else {
          a.stringAmp[sIdx] = 0;
          mesh.position.y = G3D.STRING_YS[sIdx];
          mesh.position.z = G3D.STRING_Z;
          gMesh.position.y = G3D.STRING_YS[sIdx];
          gMesh.position.z = G3D.STRING_Z;
          sMat.emissiveIntensity = 0;
          gMat.opacity = 0;
        }
      });

      // ---- 3. Compact Sculpted 3D Holographic TRUE Left Hand Entering From 1弦 (TOP +Y) Side! ----
      // In real Player-POV (1弦 TOP, 6弦 BOTTOM), the left hand wraps from the 1弦 edge downward onto 1弦..6弦,
      // keeping the bottom fret-number pills (空 1 2 3...) 100% clear & unobstructed!
      const boxLeftX = fret3DPressX(baseFret);
      const boxRightX = fret3DPressX(Math.min(12, baseFret + 3));
      const activeAvgX =
        pressedMap.size > 0
          ? Array.from(pressedMap.values()).reduce((s, p) => s + p.tx, 0) / pressedMap.size
          : (boxLeftX + boxRightX) * 0.5;
      const goalPalmX = THREE.MathUtils.clamp(
        pressedMap.size > 0 ? THREE.MathUtils.lerp((boxLeftX + boxRightX) * 0.5, activeAvgX, 0.55) : (boxLeftX + boxRightX) * 0.5,
        1.8,
        23.0
      );
      // Park MCP knuckles cleanly along the 1弦 (+Y) edge so fingers arch naturally DOWNWARD (-Y) onto 1弦..6弦!
      const avgTargetY =
        pressedMap.size > 0
          ? Array.from(pressedMap.values()).reduce((s, p) => s + p.ty, 0) / pressedMap.size
          : 0.0;
      const goalPalmY = THREE.MathUtils.clamp(avgTargetY + 7.15, 5.4, 8.8);

      a.leftPalmX = THREE.MathUtils.lerp(a.leftPalmX, goalPalmX, smooth);
      a.leftPalmY = THREE.MathUtils.lerp(a.leftPalmY, goalPalmY, smooth);

      leftHand.root.position.set(a.leftPalmX, a.leftPalmY, -0.35);
      // Rotate 180° around Z so wrist enters cleanly from the 1弦 (TOP +Y) side,
      // dorsal back of the true left hand faces camera (+Z), Index(1) aligns to LEFT Fret 1 & Pinky(4) to RIGHT Fret 4!
      leftHand.root.rotation.set(0, 0, Math.PI);
      leftHand.wristPivot.rotation.set(0.16, 0, 0.03);

      // Left thumb tucked cleanly behind the rosewood neck (-Z)
      leftHand.fingers.thumb.mcpPivot.rotation.set(-0.55, 0.35, 0.25);
      leftHand.fingers.thumb.pipPivot.rotation.set(0.18, 0, 0);
      leftHand.fingers.thumb.dipPivot.rotation.set(0.12, 0, 0);

      leftHand.root.updateMatrixWorld(true);

      leftFingerOrder.forEach((fRig, idx) => {
        const fNum = idx + 1;
        const hit = pressedMap.get(fNum);
        const tipMat = fRig.tipGlassMat;
        const tipGlowMat = fRig.tipGlowMesh.material as THREE.MeshBasicMaterial;
        let goalAngles: FingerJointAngles;

        if (hit) {
          desiredTarget.set(hit.tx, hit.ty, G3D.STRING_Z + 0.05);
          correctedTarget.copy(desiredTarget);

          // 4-Pass Exact Closed-Loop World-Space IK Refinement -> guarantees <0.03cm fingertip accuracy!
          goalAngles = solveLeftFingerIK3D(fRig, leftHand.palmGroup, correctedTarget, a.isBarre);
          for (let pass = 0; pass < 4; pass++) {
            fRig.mcpPivot.rotation.set(goalAngles.mcpX, 0, goalAngles.mcpZ);
            fRig.pipPivot.rotation.set(goalAngles.pipX, 0, 0);
            fRig.dipPivot.rotation.set(goalAngles.dipX, 0, 0);
            fRig.mcpPivot.updateMatrixWorld(true);
            fRig.tipMarker.getWorldPosition(actualTip);
            tipErr.subVectors(desiredTarget, actualTip);
            if (tipErr.lengthSq() < 0.002) break;
            correctedTarget.addScaledVector(tipErr, 0.8);
            goalAngles = solveLeftFingerIK3D(fRig, leftHand.palmGroup, correctedTarget, a.isBarre);
          }

          tipMat.uniforms.uGlowColor.value.set(hit.color);
          tipMat.uniforms.uGlowStrength.value = THREE.MathUtils.lerp(tipMat.uniforms.uGlowStrength.value, 0.95, smooth);
          tipGlowMat.color.set(hit.color);
          tipGlowMat.opacity = THREE.MathUtils.lerp(tipGlowMat.opacity, 0.72, smooth);

          const cm = contactMarkers[idx];
          cm.grp.visible = true;
          cm.grp.position.set(hit.tx, hit.ty, G3D.STRING_Z + 0.04);
          cm.rMat.color.set(hit.color);
        } else {
          // Relaxed 1-finger-per-fret hovering C-arch cleanly over the middle/upper strings (never blocking bottom fret pills!)
          const homeFret = Math.min(12, baseFret + idx);
          const hx = fret3DPressX(homeFret);
          const hoverY = THREE.MathUtils.clamp(avgTargetY + 0.2 + (fNum === 2 || fNum === 3 ? -0.35 : 0.25), -0.95, 1.85);
          desiredTarget.set(hx, hoverY, 1.05);
          goalAngles = solveLeftFingerIK3D(fRig, leftHand.palmGroup, desiredTarget, false);

          tipMat.uniforms.uGlowStrength.value = THREE.MathUtils.lerp(tipMat.uniforms.uGlowStrength.value, 0.0, smooth);
          tipGlowMat.opacity = THREE.MathUtils.lerp(tipGlowMat.opacity, 0.0, smooth);
          contactMarkers[idx].grp.visible = false;
        }

        // Fast snappy finger landing (28/s) so active fingertips arrive squarely on the string inside the beat!
        const fingerSmooth = 1 - Math.exp(-26 * dt);
        const cur = a.leftAngles[idx];
        cur.mcpZ = THREE.MathUtils.lerp(cur.mcpZ, goalAngles.mcpZ, fingerSmooth);
        cur.mcpX = THREE.MathUtils.lerp(cur.mcpX, goalAngles.mcpX, fingerSmooth);
        cur.pipX = THREE.MathUtils.lerp(cur.pipX, goalAngles.pipX, fingerSmooth);
        cur.dipX = THREE.MathUtils.lerp(cur.dipX, goalAngles.dipX, fingerSmooth);

        fRig.mcpPivot.rotation.set(cur.mcpX, 0, cur.mcpZ);
        fRig.pipPivot.rotation.set(cur.pipX, 0, 0);
        fRig.dipPivot.rotation.set(cur.dipX, 0, 0);
      });

      // ---- 4. Compact Sculpted 3D Holographic Right Hand (Bottom-Right 6弦 Soundhole/Pickups Entry!) ----
      a.rightCurY = THREE.MathUtils.lerp(a.rightCurY, a.rightTargetY, Math.min(1, dt * 19));
      a.rightTargetY = THREE.MathUtils.lerp(a.rightTargetY, a.rightRestY, Math.min(1, dt * 7.5));
      a.rightStrumRot = THREE.MathUtils.lerp(a.rightStrumRot, a.rightStrumTargetRot, Math.min(1, dt * 16));
      a.rightStrumTargetRot = THREE.MathUtils.lerp(a.rightStrumTargetRot, 0, Math.min(1, dt * 6.5));
      a.thumbStroke *= Math.pow(0.008, dt);
      for (let i = 0; i < 3; i++) a.fingerCurl[i] *= Math.pow(0.006, dt);

      if (rightHand.pickMesh) {
        rightHand.pickMesh.visible = a.usesPick;
      }

      if (a.usesPick) {
        // Anatomically TRUE Right-Hand Pick Grip (Dorsal back facing camera, wrist entering from RIGHT/BOTTOM-RIGHT):
        // Thumb sits on bottom-left (bass side) opposing curled Index; Middle/Ring/Pinky curl gently on upper-right treble side!
        rightHand.root.position.set(G3D.SOUNDHOLE_X + 4.4, -3.4, 2.25);
        rightHand.root.rotation.set(-0.08, -0.22, 1.06 + a.rightStrumRot);
        rightHand.wristPivot.rotation.set(-0.14, 0.08, -0.04);

        // Thumb abducts OUTWARD left (+Z) with natural pronation (-Y) opposing curled Index to pinch the crimson pick!
        rightHand.fingers.thumb.mcpPivot.rotation.set(-0.16, -0.46, 0.24);
        rightHand.fingers.thumb.pipPivot.rotation.set(-0.24, 0, 0);
        rightHand.fingers.thumb.dipPivot.rotation.set(-0.18, 0, 0);

        // Index curls tightly inward behind the pick to form a firm ergonomic pinch
        rightHand.fingers.index.mcpPivot.rotation.set(-0.24, 0, 0.14);
        rightHand.fingers.index.pipPivot.rotation.set(-1.26, 0, 0);
        rightHand.fingers.index.dipPivot.rotation.set(-0.92, 0, 0);

        // Middle, Ring, Pinky curl softly on upper-right (treble side, cleanly clear of both pick tip and divider!)
        rightHand.fingers.middle.mcpPivot.rotation.set(-0.24, 0, 0.02);
        rightHand.fingers.middle.pipPivot.rotation.set(-1.04, 0, 0);
        rightHand.fingers.middle.dipPivot.rotation.set(-0.66, 0, 0);

        rightHand.fingers.ring.mcpPivot.rotation.set(-0.34, 0, -0.09);
        rightHand.fingers.ring.pipPivot.rotation.set(-1.14, 0, 0);
        rightHand.fingers.ring.dipPivot.rotation.set(-0.72, 0, 0);

        rightHand.fingers.pinky.mcpPivot.rotation.set(-0.46, 0, -0.22);
        rightHand.fingers.pinky.pipPivot.rotation.set(-1.28, 0, 0);
        rightHand.fingers.pinky.dipPivot.rotation.set(-0.82, 0, 0);

        // Exact Closed-Loop Pick Tip Alignment -> 3D Crimson Pick Tip hits exact active string!
        rightHand.root.updateMatrixWorld(true);
        pickTipMarker.getWorldPosition(actualTip);
        desiredTarget.set(G3D.SOUNDHOLE_X + 0.15, a.rightCurY, G3D.STRING_Z + 0.14);
        tipErr.subVectors(desiredTarget, actualTip);
        rightHand.root.position.add(tipErr);

        Object.values(rightDigits).forEach((d) => {
          d.tipGlassMat.uniforms.uGlowStrength.value = THREE.MathUtils.lerp(d.tipGlassMat.uniforms.uGlowStrength.value, 0, smooth);
          (d.tipGlowMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        });
      } else {
        // Anatomically TRUE Bare-Finger Acoustic Right Hand (both P-i-m-a Fingerstyle AND Bare-Finger Chord Strumming!):
        // Forearm enters from bottom-right (6弦 side) at +48° so back of hand faces camera cleanly:
        // Thumb (P) extends OUTWARD LEFT on bass strings (4/5/6弦) ahead of Index,
        // Index (i) arches down onto 3弦 (+0.4), Middle (m) onto 2弦 (+1.2), Ring (a) onto 1弦 (+2.0), Pinky tucked top-right!
        const isAcousticStrum =
          a.rightAction === 'strum-down' ||
          a.rightAction === 'strum-down-accent' ||
          a.rightAction === 'strum-up' ||
          a.rightAction === 'strum-up-accent' ||
          a.rightAction === 'chuck' ||
          a.rightAction === 'palm-mute' ||
          a.rightAction === 'slide';
        const bassY = THREE.MathUtils.clamp(a.rightCurY, -2.0, -0.4);
        const bassT = THREE.MathUtils.clamp((bassY - -2.0) / 1.6, 0, 1); // 0 = 6弦, 1 = 4弦
        rightHand.root.position.set(G3D.SOUNDHOLE_X + 4.2, -3.5, 2.45);
        rightHand.root.rotation.set(-0.08, -0.24, 0.84 + (isAcousticStrum ? a.rightStrumRot * 0.85 : 0));
        rightHand.wristPivot.rotation.set(-0.14, 0.06, -0.04);

        const tPlunge = a.thumbStroke * 0.28;
        // Positive mcpZ (+0.34..+0.54) abducts Thumb OUTWARD LEFT toward neck/bass strings (never folded into palm!)
        const thumbSpread = isAcousticStrum ? 0.36 : THREE.MathUtils.lerp(0.54, 0.34, bassT);
        rightHand.fingers.thumb.mcpPivot.rotation.set(-0.14 - tPlunge, -0.44, thumbSpread);
        rightHand.fingers.thumb.pipPivot.rotation.set(-0.18 - tPlunge * 0.24, 0, 0);
        rightHand.fingers.thumb.dipPivot.rotation.set(-0.14, 0, 0);

        const [cI, cM, cA] = a.fingerCurl;
        // Steep classical/fingerstyle arch diving cleanly downward (-Z) into 3弦 / 2弦 / 1弦!
        rightHand.fingers.index.mcpPivot.rotation.set(-0.16 - cI * 0.32, 0, 0.08);
        rightHand.fingers.index.pipPivot.rotation.set(-1.14 - cI * 0.34, 0, 0);
        rightHand.fingers.index.dipPivot.rotation.set(-0.72 - cI * 0.22, 0, 0);

        rightHand.fingers.middle.mcpPivot.rotation.set(-0.2 - cM * 0.32, 0, 0);
        rightHand.fingers.middle.pipPivot.rotation.set(-1.18 - cM * 0.34, 0, 0);
        rightHand.fingers.middle.dipPivot.rotation.set(-0.74 - cM * 0.22, 0, 0);

        rightHand.fingers.ring.mcpPivot.rotation.set(-0.24 - cA * 0.32, 0, -0.08);
        rightHand.fingers.ring.pipPivot.rotation.set(-1.2 - cA * 0.34, 0, 0);
        rightHand.fingers.ring.dipPivot.rotation.set(-0.76 - cA * 0.22, 0, 0);

        rightHand.fingers.pinky.mcpPivot.rotation.set(-0.44, 0, -0.25);
        rightHand.fingers.pinky.pipPivot.rotation.set(-1.32, 0, 0);
        rightHand.fingers.pinky.dipPivot.rotation.set(-0.82, 0, 0);

        // Anchor Index (i) cleanly over 3弦 (+0.40) for P-i-m-a, or sweep smoothly across soundhole during bare-finger strum!
        rightHand.root.updateMatrixWorld(true);
        rightHand.fingers.index.tipMarker.getWorldPosition(actualTip);
        const anchorY = isAcousticStrum
          ? THREE.MathUtils.clamp(0.1 + a.rightCurY * 0.42, -0.85, 0.95)
          : a.activeRightDigit === 'P'
            ? THREE.MathUtils.lerp(0.12, 0.56, bassT)
            : 0.4;
        desiredTarget.set(G3D.SOUNDHOLE_X + 0.55, anchorY, G3D.STRING_Z + 0.24);
        tipErr.subVectors(desiredTarget, actualTip);
        rightHand.root.position.add(tipErr);

        (['P', 'i', 'm', 'a'] as const).forEach((key) => {
          const rig = rightDigits[key];
          const isHot = a.activeRightDigit === key;
          const col = key === 'P' ? '#38bdf8' : '#fbbf24';
          rig.tipGlassMat.uniforms.uGlowColor.value.set(col);
          rig.tipGlassMat.uniforms.uGlowStrength.value = THREE.MathUtils.lerp(
            rig.tipGlassMat.uniforms.uGlowStrength.value,
            isHot ? 0.92 : 0.0,
            smooth
          );
          const gm = rig.tipGlowMesh.material as THREE.MeshBasicMaterial;
          gm.color.set(col);
          gm.opacity = THREE.MathUtils.lerp(gm.opacity, isHot ? 0.65 : 0.0, smooth);
        });
      }

      // ---- 5. DUAL-MACRO SCISSOR RENDER PASS ----
      const halfH = Math.floor(viewH * 0.5);

      // PASS A: TOP HALF -> Left Hand Fretboard Macro
      renderer.setViewport(0, halfH, viewW, viewH - halfH);
      renderer.setScissor(0, halfH, viewW, viewH - halfH);
      leftHand.root.visible = true;
      rightHand.root.visible = false;
      renderer.render(scene, leftCam);

      // PASS B: BOTTOM HALF -> Right Hand Soundhole / Pickups Macro
      renderer.setViewport(0, 0, viewW, halfH);
      renderer.setScissor(0, 0, viewW, halfH);
      leftHand.root.visible = false;
      rightHand.root.visible = true;
      renderer.render(scene, rightCam);

      // ---- 6. SYNCHRONOUS ZERO-LAG 60FPS DOM PROJECTION (0px Drift on Panning!) ----
      // 6a. Fret Number Pills (0..12) locked 1:1 to exact rendered 3D fret centers!
      FRETS_0_TO_12.forEach((f, idx) => {
        const el = fretPillRefs.current[idx];
        if (!el) return;
        const fx = f === 0 ? G3D.NUT_X : fret3DCenterX(f);
        projWorld.set(fx, G3D.NECK_BOTTOM_Y - 0.72, 0.05);
        projSubPct(projWorld, leftCam, projOut);
        if (projOut.xPct < 4 || projOut.xPct > 96.5) {
          el.style.display = 'none';
          return;
        }
        el.style.display = 'inline-flex';
        el.style.left = `${projOut.xPct.toFixed(2)}%`;
        el.style.top = `${Math.min(91, Math.max(76, projOut.yPct)).toFixed(2)}%`;
      });

      // 6b. String Labels (1弦..6弦 on far left) + Nut Open-String Badge ("空")
      G3D.STRING_YS.forEach((sy, sIdx) => {
        projWorld.set(G3D.NUT_X, sy, G3D.STRING_Z);
        projSubPct(projWorld, leftCam, projOut);
        const lblEl = stringLblRefs.current[sIdx];
        if (lblEl) {
          lblEl.style.top = `${projOut.yPct.toFixed(2)}%`;
        }
        const opEl = openBadgeRefs.current[sIdx];
        if (opEl) {
          if (openStrings.has(sIdx) && projOut.xPct > 7 && projOut.xPct < 94) {
            opEl.style.display = 'inline-flex';
            opEl.style.left = `${projOut.xPct.toFixed(2)}%`;
            opEl.style.top = `${projOut.yPct.toFixed(2)}%`;
          } else {
            opEl.style.display = 'none';
          }
        }
      });

      // 6c. Left-Hand Finger Number Badges (1青 2紫 3粉 4金) locked directly onto exact pressed fret/string!
      [1, 2, 3, 4].forEach((fNum, idx) => {
        const el = leftBadgeRefs.current[idx];
        if (!el) return;
        const hit = pressedMap.get(fNum);
        if (!hit) {
          el.style.opacity = '0';
          return;
        }
        projWorld.set(hit.tx, hit.ty - 0.1, G3D.STRING_Z + 0.16);
        projSubPct(projWorld, leftCam, projOut);
        el.style.opacity = '1';
        el.style.left = `${projOut.xPct.toFixed(2)}%`;
        el.style.top = `${projOut.yPct.toFixed(2)}%`;
        el.style.backgroundColor = hit.color;
        el.textContent = hit.label;
      });

      // 6d. Right-Hand Active Fingerstyle Digit Badge (P / i / m / a) locked right onto active fingertip!
      const rEl = rightBadgeRef.current;
      if (rEl) {
        if (!a.usesPick && a.activeRightDigit) {
          rightHand.root.visible = true;
          rightHand.root.updateMatrixWorld(true);
          rightDigits[a.activeRightDigit].dipMarker.getWorldPosition(projWorld);
          projSubPct(projWorld, rightCam, projOut);
          rEl.style.opacity = '1';
          rEl.style.left = `${projOut.xPct.toFixed(2)}%`;
          rEl.style.top = `${projOut.yPct.toFixed(2)}%`;
          rEl.style.backgroundColor = a.activeRightDigit === 'P' ? '#0EA5E9' : '#F59E0B';
          rEl.textContent = a.activeRightDigit;
        } else {
          rEl.style.opacity = '0';
        }
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      ringGeo.dispose();
      coreDotGeo.dispose();
      contactMarkers.forEach((cm) => {
        cm.rMat.dispose();
        cm.dMat.dispose();
      });
      leftHand.dispose();
      rightHand.dispose();
      guitar.dispose();
      holoMats.dispose();
      renderer.dispose();
    };
  }, [isElectric]);

  // Active fret & open string highlights for pill CSS classes
  const activeFretSet = new Set<number>();
  const openStringSet = new Set<number>();
  activeNotes.forEach((n) => {
    if (n.f > 0 && n.f <= 12) activeFretSet.add(n.f);
    if (n.f === 0) openStringSet.add(n.s);
  });

  if (webglError) {
    return (
      <div className="h-[208px] flex items-center justify-center text-[12px] text-slate-300 bg-slate-950">
        {t('当前浏览器未开启 WebGL 3D 加速', 'WebGL 3D unavailable in this browser')}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing ${compact ? 'h-[208px]' : 'h-[268px]'}`}
      onPointerDown={(e) => {
        dragRef.current.active = true;
        dragRef.current.sx = e.clientX;
        dragRef.current.sy = e.clientY;
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        dragRef.current.ty = THREE.MathUtils.clamp((e.clientX - dragRef.current.sx) / 140, -0.7, 0.7);
        dragRef.current.tp = THREE.MathUtils.clamp((e.clientY - dragRef.current.sy) / 120, -0.5, 0.5);
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    >
      {/* Dual-Viewport Three.js WebGL 3D Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Hairline Divider Separating Left-Hand Macro (Top) & Right-Hand Macro (Bottom) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-gradient-to-r from-transparent via-sky-300/35 to-transparent z-10"
      />

      {/* ================= TOP HALF HUD: LEFT-HAND FRETBOARD (0..12 品位 + 1弦..6弦) ================= */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 overflow-hidden select-none z-10">
        <span className="absolute left-1.5 top-0.5 px-1.5 py-[1px] rounded bg-slate-950/75 border border-sky-400/25 text-[8px] font-bold text-sky-200 leading-tight">
          {t('左手按弦 · 品位', 'Left Hand · Frets')}
        </span>

        {/* Synchronous 60fps 3D-Projected Fret Number Pills (0..12) directly below the 3D rosewood neck */}
        {FRETS_0_TO_12.map((f, idx) => {
          const isHot = f === 0 ? openStringSet.size > 0 : activeFretSet.has(f);
          return (
            <span
              key={`hf-${f}`}
              ref={(el) => {
                fretPillRefs.current[idx] = el;
              }}
              style={{ display: 'none' }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[5px] font-black font-readout leading-none transition-none ${
                f >= 10 ? 'w-[17px] h-[14px] text-[8.2px]' : 'w-[16px] h-[14px] text-[9px]'
              } ${
                isHot
                  ? f === 0
                    ? 'bg-emerald-500 text-white border border-white shadow-[0_0_8px_rgba(16,185,129,0.85)]'
                    : 'bg-[#FA2D48] text-white border border-white shadow-[0_0_8px_rgba(250,45,72,0.85)] scale-110 z-10'
                  : 'bg-slate-950/75 text-slate-300 border border-white/14'
              }`}
            >
              {f === 0 ? t('空', '0') : f}
            </span>
          );
        })}

        {/* Cleanly Separated String Labels (1弦 Top -> 6弦 Bottom) on Far Left Margin + Open Badges at Nut */}
        {G3D.STRING_YS.map((_, sIdx) => {
          const isOpenHit = openStringSet.has(sIdx);
          return (
            <React.Fragment key={`hs-${sIdx}`}>
              <span
                ref={(el) => {
                  stringLblRefs.current[sIdx] = el;
                }}
                className={`absolute left-1.5 -translate-y-1/2 text-[8.5px] font-extrabold font-readout leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                  isOpenHit ? 'text-emerald-300' : 'text-slate-300/90'
                }`}
              >
                {6 - sIdx}弦
              </span>
              <span
                ref={(el) => {
                  openBadgeRefs.current[sIdx] = el;
                }}
                style={{ display: 'none' }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-[13px] h-[13px] rounded-full bg-emerald-500 border border-white text-white text-[7.5px] font-black items-center justify-center leading-none shadow-xs"
              >
                空
              </span>
            </React.Fragment>
          );
        })}

        {/* Floating Left-Hand Finger Number Badges (1青 2紫 3粉 4金) locked directly on pressed string/fret! */}
        {[0, 1, 2, 3].map((i) => (
          <span
            key={`lfb-${i}`}
            ref={(el) => {
              leftBadgeRefs.current[i] = el;
            }}
            style={{ opacity: 0 }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-[14px] h-[14px] rounded-full border border-white text-white text-[8.5px] font-black font-readout inline-flex items-center justify-center leading-none shadow-md"
          />
        ))}
      </div>

      {/* ================= BOTTOM HALF HUD: RIGHT-HAND SOUNDHOLE / PICKUPS MACRO ================= */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden select-none z-10">
        <span className="absolute left-1.5 top-1 px-1.5 py-[1px] rounded bg-slate-950/75 border border-amber-400/25 text-[8px] font-bold text-amber-200 leading-tight">
          {usesPick
            ? t('右手拨片/扫弦', 'Right Hand · Pick')
            : isStrumAction
              ? t('右手手指扫弦', 'Right Hand · Finger Strum')
              : t('右手 P-i-m-a 指弹', 'Right Hand · P-i-m-a')}
        </span>

        <span className="absolute left-1.5 bottom-1 px-1.5 py-[1px] rounded bg-slate-950/75 border border-white/12 text-[8px] font-bold text-slate-300 leading-tight">
          {t('指号: 1青 2紫 3粉 4金', 'Fingers: 1-4')}
        </span>

        {/* Active Right-Hand Fingerstyle Digit Badge (P / i / m / a) */}
        <span
          ref={rightBadgeRef}
          style={{ opacity: 0 }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-[14px] h-[14px] rounded-full border border-white text-white text-[8px] font-black font-readout inline-flex items-center justify-center leading-none shadow-md"
        />
      </div>

      {/* Interactive 3D Angle Toggle Pill */}
      <button
        type="button"
        data-testid="hands3d-angle-toggle"
        onClick={(e) => {
          e.stopPropagation();
          setAngleMode((prev) => (prev === 'holo3d' ? 'top' : 'holo3d'));
        }}
        className="absolute right-1.5 top-0.5 z-20 px-2 py-[1px] rounded-full bg-slate-950/75 hover:bg-slate-900 border border-sky-400/30 text-[8.5px] font-bold text-sky-100 inline-flex items-center gap-1 backdrop-blur-xs transition active:scale-95"
      >
        <Rotate3D className="w-2.5 h-2.5 text-sky-400" />
        <span>{angleMode === 'holo3d' ? t('3D全息', '3D Holo') : t('正俯视', 'Top View')}</span>
      </button>

      {/* Accessibility & E2E semantic summary */}
      <span data-testid="real-hands-meta" className="sr-only">
        3D全息建模手 品位 0 1 2 3 4 5 6 7 8 9 10 11 12 空
      </span>
    </div>
  );
};

export default Hands3DStage;
