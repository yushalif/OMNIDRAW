/**
 * OmniBoard PWA — Interactive 3D Model Viewer, Blender Spatial Vector Lab,
 * Parametric Shape Studio, 3D Equation Surface Plotter (z = f(x,y)),
 * Side/Edge Text Texture Labeling & Binary .GLB Exporter (`js/features/model-3d-viewer.js`)
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { loadScriptsSequential, getViewportCenterWorld } from '../core/utils.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const THREE_CDN_BASE = 'https://cdn.jsdelivr.net/npm/three@0.128.0';
const THREE_SCRIPTS = [
  `${THREE_CDN_BASE}/build/three.min.js`,
  `${THREE_CDN_BASE}/examples/js/controls/OrbitControls.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/DRACOLoader.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/GLTFLoader.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/OBJLoader.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/STLLoader.js`,
  `${THREE_CDN_BASE}/examples/js/exporters/GLTFExporter.js`
];

const CUBE_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`;
const AXES_3D_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9l7.5 4.5"/><path d="M12 12 4.5 16.5"/><polyline points="9 6 12 3 15 6"/><polyline points="18.5 13 19.5 16.5 16 17.5"/><polyline points="8 17.5 4.5 16.5 5.5 13"/></svg>`;

function ensure3DPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('model3DMeta')) {
    CUSTOM_FABRIC_PROPS.push('model3DMeta');
  }
}

function dismissAnyStuckDropOverlays() {
  try {
    window.dispatchEvent(new Event('dragleave'));
    document.dispatchEvent(new Event('dragleave'));
  } catch (_) {}

  document.querySelectorAll('div, section').forEach((el) => {
    if (
      el.children.length <= 4 &&
      el.textContent &&
      el.textContent.includes('Drop Local Video or Image Files Onto OmniBoard')
    ) {
      el.classList.add('hidden');
      el.style.display = 'none';
      el.style.pointerEvents = 'none';
      el.style.opacity = '0';
    }
  });
}

/**
 * Compiles a 2-variable surface equation z = f(x, y) into a fast JS function (x, y) => z.
 */
export function compileSurfaceEquation2D(rawExpr) {
  if (!rawExpr || typeof rawExpr !== 'string') return null;
  let expr = rawExpr
    .trim()
    .replace(/^z\s*=\s*/i, '')
    .replace(/^f\s*\(\s*x\s*,\s*y\s*\)\s*=\s*/i, '')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi');

  if (!expr || /[^a-zA-Z0-9_+\-*/^().\s,]/.test(expr)) return null;

  const tokens = [
    ['asin', '__ASIN__'],
    ['acos', '__ACOS__'],
    ['atan', '__ATAN__'],
    ['sqrt', '__SQRT__'],
    ['sin', '__SIN__'],
    ['cos', '__COS__'],
    ['tan', '__TAN__'],
    ['abs', '__ABS__'],
    ['exp', '__EXP__'],
    ['ln', '__LN__'],
    ['log', '__LOG__'],
    ['max', '__MAX__'],
    ['min', '__MIN__'],
    ['pi', '__PI__']
  ];

  tokens.forEach(([w, tk]) => {
    expr = expr.replace(new RegExp(`\\b${w}\\b`, 'gi'), tk);
  });

  expr = expr
    .replace(/(\d|\))(?=\s*(x|y|__[A-Z]+__|\())/gi, '$1*')
    .replace(/(x|y|__PI__)(?=\s*(\d|\(|x|y|__[A-Z]+__))/gi, '$1*')
    .replace(/\^/g, '**');

  const map = {
    __ASIN__: 'Math.asin',
    __ACOS__: 'Math.acos',
    __ATAN__: 'Math.atan',
    __SQRT__: 'Math.sqrt',
    __SIN__: 'Math.sin',
    __COS__: 'Math.cos',
    __TAN__: 'Math.tan',
    __ABS__: 'Math.abs',
    __EXP__: 'Math.exp',
    __LN__: 'Math.log',
    __LOG__: 'Math.log10',
    __MAX__: 'Math.max',
    __MIN__: 'Math.min',
    __PI__: 'Math.PI'
  };

  Object.keys(map).forEach((tk) => {
    expr = expr.split(tk).join(map[tk]);
  });

  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function('x', 'y', `"use strict"; return (${expr});`);
    fn(1, 1);
    return fn;
  } catch (_) {
    return null;
  }
}

export function parseVectorEquationString(rawStr, fallback = { x: 0, y: 0, z: 0 }) {
  if (!rawStr || typeof rawStr !== 'string') return { ...fallback };
  const s = rawStr
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .replace(/\\hat\{?([ijk])\}?/gi, '$1')
    .replace(/[<>()[\]]/g, '');

  if (/^[+-]?\d*\.?\d+,[+-]?\d*\.?\d+,[+-]?\d*\.?\d+$/.test(s)) {
    const parts = s.split(',').map(Number);
    return {
      x: Number.isFinite(parts[0]) ? parts[0] : 0,
      y: Number.isFinite(parts[1]) ? parts[1] : 0,
      z: Number.isFinite(parts[2]) ? parts[2] : 0
    };
  }

  let x = 0;
  let y = 0;
  let z = 0;
  let matchedAny = false;
  const termRegex = /([+-]?\d*\.?\d*)([ijkxyz])/gi;
  let match;
  while ((match = termRegex.exec(s)) !== null) {
    matchedAny = true;
    const rawCoeff = match[1];
    const axisChar = match[2].toLowerCase();
    let val = 1;
    if (rawCoeff === '-' || rawCoeff === '+') val = rawCoeff === '-' ? -1 : 1;
    else if (rawCoeff !== '') val = parseFloat(rawCoeff);
    if (!Number.isFinite(val)) val = 0;
    if (axisChar === 'i' || axisChar === 'x') x += val;
    else if (axisChar === 'j' || axisChar === 'y') y += val;
    else if (axisChar === 'k' || axisChar === 'z') z += val;
  }
  return matchedAny ? { x, y, z } : { ...fallback };
}

export function formatVectorEquationString(v) {
  const fmtComp = (val, unit, isFirst) => {
    const n = Number(Number(val || 0).toFixed(2));
    const sign = n < 0 ? ' - ' : isFirst ? '' : ' + ';
    const absVal = Math.abs(n);
    return `${sign}${absVal}${unit}`;
  };
  return `${fmtComp(v.x, 'i', true)}${fmtComp(v.y, 'j', false)}${fmtComp(v.z, 'k', false)}`;
}

function createBillboardTextSprite(text, colorHex = '#f8fafc', fontSizePx = 38, scaleVal = 0.55) {
  const { THREE } = window;
  const canvas = document.createElement('canvas');
  const charCount = Math.max(4, String(text).length);
  canvas.width = Math.max(160, Math.min(512, charCount * 28));
  canvas.height = 84;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `800 ${fontSizePx}px "JetBrains Mono", Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(9, 13, 22, 0.9)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);

  ctx.fillStyle = colorHex;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false
  });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(scaleVal * aspect, scaleVal, 1);
  return sprite;
}

/**
 * Creates a PBR MeshStandardMaterial with a baked 512x512 CanvasTexture containing base color,
 * subtle border frame, and centered Side/Face Text so it renders in 3D AND exports inside .GLB!
 */
function createFaceTexturedMaterial(baseColorHex, labelText = '') {
  const { THREE } = window;
  const cleanText = String(labelText || '').trim();
  if (!cleanText) {
    return new THREE.MeshStandardMaterial({
      color: baseColorHex,
      roughness: 0.3,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle geometric frame on the face
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 476, 476);

  // Dynamic font sizing based on label length
  const fontSize = cleanText.length <= 3 ? 150 : cleanText.length <= 8 ? 86 : 54;
  ctx.font = `800 ${fontSize}px "Inter", "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.strokeText(cleanText, 256, 256);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(cleanText, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  tex.needsUpdate = true;

  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.32,
    metalness: 0.12,
    side: THREE.DoubleSide
  });
}

/**
 * Creates a 3D exportable Edge Label Plaque Mesh (so edge labels like "a = 4", "h", "r" export in .GLB!)
 */
function create3DEdgeLabelPlaqueMesh(text, posVec3) {
  const { THREE } = window;
  const clean = String(text || '').trim();
  if (!clean) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.fillRect(6, 6, 244, 116);
  ctx.strokeRect(6, 6, 244, 116);

  ctx.font = '800 54px "JetBrains Mono", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(clean, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;

  const geom = new THREE.PlaneGeometry(0.95, 0.48);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    transparent: true
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(posVec3);
  mesh.userData.isEdgePlaque = true;
  return mesh;
}

function create3DVectorArrowGroup(vec3, colorHex, cssColor, labelText) {
  const { THREE } = window;
  const group = new THREE.Group();
  const len = vec3.length();
  if (len < 0.001) return group;

  const dir = vec3.clone().normalize();
  const headLen = Math.min(0.62, Math.max(0.28, len * 0.16));
  const headRadius = headLen * 0.36;
  const shaftLen = Math.max(0.01, len - headLen);
  const shaftRadius = Math.max(0.045, headRadius * 0.34);

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.25,
    metalness: 0.15,
    emissive: colorHex,
    emissiveIntensity: 0.22
  });

  const shaftGeom = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 16);
  shaftGeom.translate(0, shaftLen / 2, 0);
  const shaftMesh = new THREE.Mesh(shaftGeom, mat);

  const coneGeom = new THREE.ConeGeometry(headRadius, headLen, 20);
  coneGeom.translate(0, shaftLen + headLen / 2, 0);
  const coneMesh = new THREE.Mesh(coneGeom, mat);

  const arrowMeshGroup = new THREE.Group();
  arrowMeshGroup.add(shaftMesh, coneMesh);

  const up = new THREE.Vector3(0, 1, 0);
  if (dir.y < -0.9999) {
    arrowMeshGroup.rotation.set(Math.PI, 0, 0);
  } else {
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);
    arrowMeshGroup.quaternion.copy(quat);
  }
  group.add(arrowMeshGroup);

  if (labelText) {
    const labelSprite = createBillboardTextSprite(labelText, cssColor, 34, 0.52);
    labelSprite.position.copy(vec3.clone().addScaledVector(dir, 0.45));
    group.add(labelSprite);
  }

  return group;
}

function create3DAngleArcGroup(dirA, dirB, radius, colorHex, cssColor, labelPrefix = '') {
  const { THREE } = window;
  const group = new THREE.Group();
  const u = dirA.clone().normalize();
  const v = dirB.clone().normalize();
  const dot = Math.max(-1, Math.min(1, u.dot(v)));
  const angleRad = Math.acos(dot);
  const angleDeg = (angleRad * 180) / Math.PI;

  if (angleRad < 0.005) return { group, angleDeg: 0 };

  let rotAxis = new THREE.Vector3().crossVectors(u, v);
  if (rotAxis.lengthSq() < 1e-6) {
    rotAxis =
      Math.abs(u.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    rotAxis.cross(u).normalize();
  } else {
    rotAxis.normalize();
  }

  const segments = 32;
  const arcPts = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const q = new THREE.Quaternion().setFromAxisAngle(rotAxis, angleRad * t);
    const pt = u.clone().applyQuaternion(q).multiplyScalar(radius);
    arcPts.push(pt);
  }

  const arcGeom = new THREE.BufferGeometry().setFromPoints(arcPts);
  const arcMat = new THREE.LineBasicMaterial({
    color: colorHex,
    linewidth: 2,
    transparent: true,
    opacity: 0.95
  });
  group.add(new THREE.Line(arcGeom, arcMat));

  const fanPositions = [];
  for (let i = 0; i < segments; i += 1) {
    fanPositions.push(
      0, 0, 0,
      arcPts[i].x, arcPts[i].y, arcPts[i].z,
      arcPts[i + 1].x, arcPts[i + 1].y, arcPts[i + 1].z
    );
  }
  const fanGeom = new THREE.BufferGeometry();
  fanGeom.setAttribute('position', new THREE.Float32BufferAttribute(fanPositions, 3));
  const fanMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  group.add(new THREE.Mesh(fanGeom, fanMat));

  const midQ = new THREE.Quaternion().setFromAxisAngle(rotAxis, angleRad * 0.5);
  const midDir = u.clone().applyQuaternion(midQ);
  const text = `${labelPrefix}${angleDeg.toFixed(1)}°`;
  const sprite = createBillboardTextSprite(text, cssColor, 32, 0.44);
  sprite.position.copy(midDir.multiplyScalar(radius + 0.36));
  group.add(sprite);

  return { group, angleDeg };
}

function inject3DViewerStyles() {
  document.getElementById('omniboard-3d-viewer-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-3d-viewer-styles';
  style.textContent = `
    .omni-3d-card {
      position: fixed;
      z-index: 540;
      background: #111622;
      border: 2px solid #38bdf8;
      border-radius: 12px;
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform-origin: top left;
      user-select: none;
    }

    .omni-3d-card.pass-through-mode {
      pointer-events: none;
      border-color: #64748b;
    }

    .omni-3d-card.pass-through-mode .omni-3d-header {
      pointer-events: auto;
    }

    .omni-3d-header {
      height: 34px;
      background: rgba(15, 23, 42, 0.96);
      border-bottom: 1px solid rgba(148, 163, 184, 0.22);
      padding: 0 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      color: #f8fafc;
      font-size: 11px;
      font-weight: 700;
      flex-shrink: 0;
    }

    .omni-3d-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #38bdf8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 175px;
    }

    .omni-3d-controls {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }

    .omni-3d-btn {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 5px;
      height: 23px;
      padding: 0 7px;
      font-size: 10.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      transition: all 0.1s ease;
    }

    .omni-3d-btn:hover {
      background: #334155;
      border-color: #38bdf8;
      color: #ffffff;
    }

    .omni-3d-btn.active {
      background: #2563eb;
      border-color: #60a5fa;
      color: #ffffff;
    }

    .omni-3d-btn.plane-xy.active {
      background: rgba(59, 130, 246, 0.35);
      border-color: #60a5fa;
      color: #93c5fd;
    }

    .omni-3d-btn.plane-xz.active {
      background: rgba(34, 197, 94, 0.3);
      border-color: #4ade80;
      color: #86efac;
    }

    .omni-3d-btn.plane-yz.active {
      background: rgba(239, 68, 68, 0.3);
      border-color: #f87171;
      color: #fca5a5;
    }

    .omni-3d-btn.danger:hover {
      background: #dc2626;
      border-color: #f87171;
    }

    .omni-3d-viewport {
      flex: 1;
      position: relative;
      width: 100%;
      height: calc(100% - 34px);
      cursor: grab;
      touch-action: none;
      background: radial-gradient(circle at center, #222938 0%, #11151f 100%);
      overflow: hidden;
    }

    .omni-3d-viewport:active {
      cursor: grabbing;
    }

    .omni-3d-stats {
      position: absolute;
      bottom: 8px;
      left: 10px;
      background: rgba(9, 13, 22, 0.84);
      color: #94a3b8;
      border: 1px solid rgba(148, 163, 184, 0.24);
      border-radius: 6px;
      padding: 3px 8px;
      font-family: var(--font-mono);
      font-size: 10px;
      pointer-events: none;
      z-index: 6;
    }

    .omni-3d-spatial-bar {
      position: absolute;
      top: 8px;
      left: 10px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(148, 163, 184, 0.24);
      border-radius: 7px;
      padding: 3px 5px;
      backdrop-filter: blur(8px);
      z-index: 6;
    }

    .omni-3d-clip-bar {
      position: absolute;
      top: 42px;
      left: 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 8px;
      padding: 4px 8px;
      color: #e2e8f0;
      font-size: 10.5px;
      font-weight: 700;
      backdrop-filter: blur(8px);
      z-index: 7;
    }

    .omni-3d-clip-bar.hidden {
      display: none !important;
    }

    .omni-3d-clip-slider {
      width: 115px;
      accent-color: #38bdf8;
      cursor: pointer;
    }

    .omni-3d-vector-drawer,
    .omni-3d-shape-drawer {
      position: absolute;
      top: 42px;
      left: 10px;
      width: min(370px, calc(100% - 20px));
      max-height: calc(100% - 86px);
      overflow-y: auto;
      background: rgba(11, 17, 30, 0.95);
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      border-radius: 10px;
      padding: 8px 10px;
      color: #f8fafc;
      font-size: 11px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(12px);
      z-index: 8;
      cursor: default;
    }

    .omni-3d-vector-drawer.hidden,
    .omni-3d-shape-drawer.hidden {
      display: none !important;
    }

    .omni-vec-row {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .omni-vec-eq-input {
      flex: 1;
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
      border-radius: 5px;
      padding: 3px 6px;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      outline: none;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .omni-vec-eq-input:focus {
      border-color: #38bdf8;
    }

    .omni-vec-num-input {
      width: 44px;
      background: #0f172a;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 4px;
      padding: 2px 4px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      text-align: center;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .omni-knob-grid {
      display: grid;
      grid-template-columns: 78px 1fr 38px;
      align-items: center;
      gap: 5px;
      font-size: 10.5px;
      color: #cbd5e1;
    }

    .omni-face-label-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
    }

    .omni-face-input {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
      border-radius: 4px;
      padding: 2px 5px;
      font-size: 10px;
      font-weight: 700;
      width: 100%;
      box-sizing: border-box;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .omni-vec-readout {
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 6px;
      padding: 5px 7px;
      font-family: var(--font-mono);
      font-size: 10px;
      line-height: 1.45;
      color: #cbd5e1;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .omni-3d-axis-bar {
      position: absolute;
      bottom: 8px;
      right: 10px;
      display: inline-flex;
      gap: 4px;
      background: rgba(15, 23, 42, 0.82);
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 7px;
      padding: 3px 5px;
      z-index: 6;
    }

    .omni-3d-gizmo-canvas {
      position: absolute;
      top: 8px;
      right: 10px;
      width: 86px;
      height: 86px;
      cursor: pointer;
      z-index: 6;
    }

    /* Floating Inline 3D Raycast Face/Edge Label Editor */
    .omni-3d-inline-labeler {
      position: absolute;
      z-index: 25;
      background: rgba(15, 23, 42, 0.96);
      border: 1.5px solid #38bdf8;
      border-radius: 8px;
      padding: 4px 6px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65);
      transform: translate(-50%, -115%);
    }

    .omni-3d-inline-labeler.hidden {
      display: none !important;
    }

    .omni-3d-inline-badge {
      background: #0284c7;
      color: #ffffff;
      font-family: var(--font-mono);
      font-size: 9.5px;
      font-weight: 800;
      padding: 2px 5px;
      border-radius: 4px;
      white-space: nowrap;
    }

    .omni-3d-inline-input {
      width: 120px;
      background: #1e293b;
      color: #fef08a;
      border: 1px solid #475569;
      border-radius: 4px;
      padding: 2px 6px;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      outline: none;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .omni-3d-inline-input:focus {
      border-color: #38bdf8;
    }
  `;
  document.head.appendChild(style);
}

export class Model3DViewerFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.threeLoaded = false;
    this.loadingPromise = null;
    this.instances = new Map();
    this.isApplyingRemote3D = false;
    this.app.model3DViewer = this;

    ensure3DPropsRegistered();
    inject3DViewerStyles();
    this.injectUIControls();
    this.bindCanvasSyncEvents();
  }

  async ensureThreeJSLoaded() {
    if (this.threeLoaded && window.THREE && window.THREE.GLTFLoader) return true;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      if (this.onToast) {
        this.onToast('Loading Three.js 3D Engine & GLB Exporter...');
      }
      await loadScriptsSequential(THREE_SCRIPTS);
      this.threeLoaded = true;
      return true;
    })();

    return this.loadingPromise;
  }

  injectUIControls() {
    document.getElementById('input-hidden-3d-import')?.remove();
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'input-hidden-3d-import';
    fileInput.accept = '.glb,.gltf,.obj,.stl';
    fileInput.className = 'hidden';
    document.body.appendChild(fileInput);
    this.fileInputEl = fileInput;

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      fileInput.value = '';
      if (file) {
        await this.import3DFileOntoBoard(file);
      }
    });

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray) {
      if (!document.getElementById('btn-more-3d-space')) {
        const spaceBtn = document.createElement('button');
        spaceBtn.type = 'button';
        spaceBtn.id = 'btn-more-3d-space';
        spaceBtn.className = 'omni-more-tray-item';
        spaceBtn.innerHTML = `
          <span class="omni-more-item-left">
            ${AXES_3D_SVG}
            <span>3D Vector &amp; Shape Lab</span>
          </span>
          <span class="omni-more-shortcut">XYZ</span>
        `;
        spaceBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          moreTray.classList.add('hidden');
          await this.spawnEmpty3DCoordinateSpace();
        });
        moreTray.insertBefore(spaceBtn, moreTray.firstChild.nextSibling);
      }

      if (!document.getElementById('btn-more-3d-model')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-more-3d-model';
        btn.className = 'omni-more-tray-item';
        btn.innerHTML = `
          <span class="omni-more-item-left">
            ${CUBE_SVG}
            <span>Import 3D Model (.glb)</span>
          </span>
          <span class="omni-more-shortcut">3D</span>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          moreTray.classList.add('hidden');
          this.fileInputEl.click();
        });
        moreTray.insertBefore(btn, moreTray.firstChild.nextSibling);
      }
    }
  }

  createProxyGroupOnBoard(title, width = 920, height = 640, worldPos = null) {
    const { fabric } = window;
    const center = getViewportCenterWorld(this.canvas);
    const cx =
      worldPos && typeof worldPos.x === 'number'
        ? Math.round(worldPos.x)
        : Math.round(center.x - width / 2);
    const cy =
      worldPos && typeof worldPos.y === 'number'
        ? Math.round(worldPos.y)
        : Math.round(center.y - height / 2);

    const frameRect = new fabric.Rect({
      width,
      height,
      rx: 12,
      ry: 12,
      fill: 'rgba(15, 23, 42, 0.08)',
      stroke: '#38bdf8',
      strokeWidth: 2,
      strokeDashArray: [6, 4],
      originX: 'center',
      originY: 'center'
    });

    const label = new fabric.Text(`3D Viewport: ${title}\n(Drag in Move Mode to reposition)`, {
      fontFamily: 'Inter, sans-serif',
      fontSize: 15,
      fontWeight: '700',
      fill: '#38bdf8',
      textAlign: 'center',
      originX: 'center',
      originY: 'center'
    });

    const group = new fabric.Group([frameRect, label], {
      left: cx,
      top: cy,
      hasControls: true,
      hasBorders: true,
      lockRotation: true,
      objectCaching: false
    });

    const omniId = generateOmniId('model3d');
    stampOmniMetadata(group, {
      omniId,
      omniType: 'model-3d',
      autoContrast: false,
      fixedStrokeWidth: true
    });

    group.set('model3DMeta', { title, width, height });

    this.canvas.add(group);
    this.canvas.setActiveObject(group);
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(group);
    historyManager.saveState('model3d:spawned');
    this.boardManager.scheduleThumbnailUpdate();
    return group;
  }

  async spawnEmpty3DCoordinateSpace(dropWorldPos = null) {
    await this.ensureThreeJSLoaded();
    const proxyObj = this.createProxyGroupOnBoard('3D Vector & Shape Studio', 920, 640, dropWorldPos);
    await this.mountWebGLStageForProxy(proxyObj, {
      fileName: '3D Vector & Shape Studio',
      emptySpaceOnly: true,
      autoOpenShapeDrawer: true
    });
    if (this.onToast) {
      this.onToast('Spawned 3D Studio — Adjust Shape Knobs, Plot 3D Equations, Label Sides, or Export .GLB!');
    }
  }

  async import3DFileOntoBoard(file, dropWorldPos = null) {
    dismissAnyStuckDropOverlays();
    try {
      await this.ensureThreeJSLoaded();
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const arrayBuffer = await file.arrayBuffer();

      const proxyObj = this.createProxyGroupOnBoard(file.name, 920, 640, dropWorldPos);
      await this.mountWebGLStageForProxy(proxyObj, {
        fileName: file.name,
        ext,
        arrayBuffer
      });

      if (this.onToast) {
        this.onToast(`Loaded 3D Model: ${file.name}`);
      }
    } catch (err) {
      if (this.onToast) {
        this.onToast(`3D Model Import Error: ${err.message}`);
      }
    }
  }

  buildBlenderSpatialReferenceGroup() {
    const { THREE } = window;
    const root = new THREE.Group();

    const gridGroup = new THREE.Group();
    const subGrid = new THREE.GridHelper(20, 20, 0x334155, 0x262f40);
    subGrid.material.transparent = true;
    subGrid.material.opacity = 0.55;

    const majorGrid = new THREE.GridHelper(20, 4, 0x475569, 0x3b4963);
    majorGrid.position.y = 0.002;
    majorGrid.material.transparent = true;
    majorGrid.material.opacity = 0.85;

    gridGroup.add(subGrid, majorGrid);
    root.add(gridGroup);

    const axesGroup = new THREE.Group();
    const axisLength = 10;

    const axisConfigs = [
      {
        name: 'X',
        dir: new THREE.Vector3(1, 0, 0),
        colorHex: 0xef4444,
        cssColor: '#f87171',
        rotEuler: new THREE.Euler(0, 0, -Math.PI / 2)
      },
      {
        name: 'Y',
        dir: new THREE.Vector3(0, 1, 0),
        colorHex: 0x22c55e,
        cssColor: '#4ade80',
        rotEuler: new THREE.Euler(0, 0, 0)
      },
      {
        name: 'Z',
        dir: new THREE.Vector3(0, 0, 1),
        colorHex: 0x3b82f6,
        cssColor: '#60a5fa',
        rotEuler: new THREE.Euler(Math.PI / 2, 0, 0)
      }
    ];

    const ticksGroup = new THREE.Group();

    axisConfigs.forEach((cfg) => {
      const posGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        cfg.dir.clone().multiplyScalar(axisLength)
      ]);
      const posMat = new THREE.LineBasicMaterial({ color: cfg.colorHex, linewidth: 2 });
      axesGroup.add(new THREE.Line(posGeom, posMat));

      const negGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        cfg.dir.clone().multiplyScalar(-axisLength)
      ]);
      const negMat = new THREE.LineDashedMaterial({
        color: cfg.colorHex,
        dashSize: 0.35,
        gapSize: 0.22,
        transparent: true,
        opacity: 0.55
      });
      const negLine = new THREE.Line(negGeom, negMat);
      negLine.computeLineDistances();
      axesGroup.add(negLine);

      const coneGeom = new THREE.ConeGeometry(0.14, 0.42, 16);
      const coneMat = new THREE.MeshBasicMaterial({ color: cfg.colorHex });
      const coneMesh = new THREE.Mesh(coneGeom, coneMat);
      coneMesh.position.copy(cfg.dir.clone().multiplyScalar(axisLength));
      coneMesh.rotation.copy(cfg.rotEuler);
      axesGroup.add(coneMesh);

      const posLabel = createBillboardTextSprite(`+${cfg.name}`, cfg.cssColor, 42, 0.58);
      posLabel.position.copy(cfg.dir.clone().multiplyScalar(axisLength + 0.65));
      axesGroup.add(posLabel);

      const negLabel = createBillboardTextSprite(`−${cfg.name}`, cfg.cssColor, 36, 0.48);
      negLabel.position.copy(cfg.dir.clone().multiplyScalar(-axisLength - 0.65));
      negLabel.material.opacity = 0.65;
      axesGroup.add(negLabel);

      for (let u = -axisLength + 1; u <= axisLength - 1; u += 1) {
        if (u === 0) continue;
        const tickPos = cfg.dir.clone().multiplyScalar(u);
        const tickHalf = u % 5 === 0 ? 0.16 : 0.08;
        const perp =
          cfg.name === 'Y' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const tGeom = new THREE.BufferGeometry().setFromPoints([
          tickPos.clone().addScaledVector(perp, -tickHalf),
          tickPos.clone().addScaledVector(perp, tickHalf)
        ]);
        const tMat = new THREE.LineBasicMaterial({
          color: cfg.colorHex,
          transparent: true,
          opacity: u % 5 === 0 ? 0.9 : 0.45
        });
        ticksGroup.add(new THREE.Line(tGeom, tMat));

        if (u % 2 === 0) {
          const numSprite = createBillboardTextSprite(String(u), cfg.cssColor, 30, 0.38);
          numSprite.position.copy(tickPos).addScaledVector(perp, -0.34);
          ticksGroup.add(numSprite);
        }
      }
    });

    root.add(axesGroup, ticksGroup);

    const planeGeom = new THREE.PlaneGeometry(20, 20);
    const xyPlane = new THREE.Mesh(
      planeGeom,
      new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    xyPlane.visible = false;

    const xzPlane = new THREE.Mesh(
      planeGeom,
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    xzPlane.rotation.x = Math.PI / 2;
    xzPlane.visible = false;

    const yzPlane = new THREE.Mesh(
      planeGeom,
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    yzPlane.rotation.y = Math.PI / 2;
    yzPlane.visible = false;

    root.add(xyPlane, xzPlane, yzPlane);

    return {
      root,
      gridGroup,
      axesGroup,
      ticksGroup,
      planes: { xy: xyPlane, xz: xzPlane, yz: yzPlane }
    };
  }

  /**
   * Builds Parametric 3D Shapes (Box, Sphere, Cylinder, Cone, Torus, Prism) OR
   * 3D Equation Surfaces z = f(x, y) with Side/Face Text Textures & Edge Label Plaques!
   */
  rebuildProceduralShapeOrSurface(inst) {
    const { THREE } = window;
    const ss = inst.shapeState;
    if (!ss) return;

    if (inst.modelRoot) {
      inst.scene.remove(inst.modelRoot);
      inst.modelRoot = null;
    }

    const rootGroup = new THREE.Group();
    rootGroup.name = `Omni3D_${ss.mode === 'equation' ? 'Surface' : ss.shapeType}`;

    const w = Math.max(0.4, Number(ss.width) || 3.2);
    const h = Math.max(0.4, Number(ss.height) || 3.2);
    const d = Math.max(0.4, Number(ss.depth) || 3.2);
    const segs = Math.max(3, Math.min(96, Math.round(Number(ss.segments) || 24)));
    const colorHex = ss.color || '#38bdf8';

    if (ss.mode === 'equation') {
      const evalFn = compileSurfaceEquation2D(ss.equationExpr);
      if (evalFn) {
        const res = 68;
        const range = Number(ss.eqRange) || 5;
        const geom = new THREE.BufferGeometry();
        const vertices = [];
        const colors = [];
        const indices = [];

        const cLow = new THREE.Color('#3b82f6');
        const cMid = new THREE.Color(colorHex);
        const cHigh = new THREE.Color('#f43f5e');

        for (let iy = 0; iy <= res; iy += 1) {
          const mathY = -range + (iy / res) * (range * 2);
          for (let ix = 0; ix <= res; ix += 1) {
            const mathX = -range + (ix / res) * (range * 2);
            let mathZ = 0;
            try {
              mathZ = evalFn(mathX, mathY);
            } catch (_) {
              mathZ = 0;
            }
            if (!Number.isFinite(mathZ)) mathZ = 0;
            mathZ = Math.max(-9.5, Math.min(9.5, mathZ));

            // Map math (x, y, z_height) -> Three.js (x, y_up = mathZ, z_depth = mathY)
            vertices.push(mathX, mathZ, mathY);

            const normH = Math.max(0, Math.min(1, (mathZ + 4) / 8));
            const vCol =
              normH < 0.5
                ? cLow.clone().lerp(cMid, normH * 2)
                : cMid.clone().lerp(cHigh, (normH - 0.5) * 2);
            colors.push(vCol.r, vCol.g, vCol.b);
          }
        }

        for (let iy = 0; iy < res; iy += 1) {
          for (let ix = 0; ix < res; ix += 1) {
            const a = iy * (res + 1) + ix;
            const b = iy * (res + 1) + (ix + 1);
            const c = (iy + 1) * (res + 1) + ix;
            const dIdx = (iy + 1) * (res + 1) + (ix + 1);
            indices.push(a, c, b);
            indices.push(b, c, dIdx);
          }
        }

        geom.setIndex(indices);
        geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geom.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.3,
          metalness: 0.12,
          side: THREE.DoubleSide,
          wireframe: inst.wireframe
        });
        rootGroup.add(new THREE.Mesh(geom, mat));
      }
    } else {
      let geom;
      let materials;
      const f = ss.faceLabels || {};

      if (ss.shapeType === 'box') {
        geom = new THREE.BoxGeometry(w, h, d);
        // BoxGeometry material group order: 0:+X(Right), 1:-X(Left), 2:+Y(Top), 3:-Y(Bottom), 4:+Z(Front), 5:-Z(Back)
        materials = [
          createFaceTexturedMaterial(colorHex, f.right),
          createFaceTexturedMaterial(colorHex, f.left),
          createFaceTexturedMaterial(colorHex, f.top),
          createFaceTexturedMaterial(colorHex, f.bottom),
          createFaceTexturedMaterial(colorHex, f.front),
          createFaceTexturedMaterial(colorHex, f.back)
        ];
      } else if (ss.shapeType === 'cylinder' || ss.shapeType === 'prism') {
        const radialSegs = ss.shapeType === 'prism' ? Math.max(3, Math.min(12, segs)) : segs;
        geom = new THREE.CylinderGeometry(w * 0.5, d * 0.5, h, radialSegs, 1, false);
        // CylinderGeometry material group order: 0:Side, 1:Top, 2:Bottom
        materials = [
          createFaceTexturedMaterial(colorHex, f.front || f.right),
          createFaceTexturedMaterial(colorHex, f.top),
          createFaceTexturedMaterial(colorHex, f.bottom)
        ];
      } else if (ss.shapeType === 'cone') {
        geom = new THREE.ConeGeometry(w * 0.5, h, segs, 1, false);
        materials = [
          createFaceTexturedMaterial(colorHex, f.front),
          createFaceTexturedMaterial(colorHex, f.bottom)
        ];
      } else if (ss.shapeType === 'sphere') {
        geom = new THREE.SphereGeometry(w * 0.5, segs, Math.max(8, Math.round(segs * 0.75)));
        materials = createFaceTexturedMaterial(colorHex, f.front);
      } else if (ss.shapeType === 'torus') {
        geom = new THREE.TorusGeometry(w * 0.5, Math.max(0.15, d * 0.22), 20, segs);
        materials = createFaceTexturedMaterial(colorHex, f.front);
      }

      if (geom) {
        const matsArray = Array.isArray(materials) ? materials : [materials];
        matsArray.forEach((m) => {
          m.wireframe = inst.wireframe;
        });
        const mesh = new THREE.Mesh(geom, materials);
        rootGroup.add(mesh);

        // Crisp wireframe edge highlight so geometric edges stand out clearly
        const edgesGeom = new THREE.EdgesGeometry(geom, 18);
        const edgesLine = new THREE.LineSegments(
          edgesGeom,
          new THREE.LineBasicMaterial({
            color: 0xe2e8f0,
            transparent: true,
            opacity: 0.42
          })
        );
        rootGroup.add(edgesLine);
      }

      // Add 3D Exportable Edge Dimension Plaques (e.g., Width 'a', Height 'b', Depth 'c')
      const el = ss.edgeLabels || {};
      const hw = w * 0.5;
      const hh = h * 0.5;
      const hd = d * 0.5;

      const pA = create3DEdgeLabelPlaqueMesh(el.a, new THREE.Vector3(0, -hh - 0.32, hd + 0.15));
      if (pA) rootGroup.add(pA);

      const pB = create3DEdgeLabelPlaqueMesh(el.b, new THREE.Vector3(hw + 0.38, 0, hd + 0.15));
      if (pB) rootGroup.add(pB);

      const pC = create3DEdgeLabelPlaqueMesh(el.c, new THREE.Vector3(hw + 0.38, -hh - 0.32, 0));
      if (pC) {
        pC.rotation.y = Math.PI / 2;
        rootGroup.add(pC);
      }
    }

    // Re-attach any custom raycast-stamped 3D surface plaques so they persist across knob tweaks and export in .GLB!
    if (Array.isArray(ss.customPins) && ss.customPins.length > 0) {
      ss.customPins.forEach((pin) => {
        if (!pin.text) return;
        const plaque = create3DEdgeLabelPlaqueMesh(pin.text, pin.position);
        if (plaque && pin.quaternion) {
          plaque.quaternion.copy(pin.quaternion);
          plaque.userData.pinId = pin.id;
          rootGroup.add(plaque);
        }
      });
    }

    inst.scene.add(rootGroup);
    inst.modelRoot = rootGroup;

    if (inst.clipState?.enabled) {
      this.applyCrossSectionClipping(inst);
    }
    inst.needsRender = true;
  }

  /**
   * Exports the active 3D model / procedural shape / equation surface to a binary `.glb` file
   * for reuse on any other slide or in Blender!
   */
  exportActiveModelAsGLB(inst) {
    const { THREE } = window;
    if (!inst.modelRoot) {
      if (this.onToast) {
        this.onToast('Open "Shapes & Eq" to generate a 3D shape or import a model first!');
      }
      return;
    }
    if (!THREE.GLTFExporter) {
      if (this.onToast) this.onToast('GLTFExporter is still loading...');
      return;
    }

    const exporter = new THREE.GLTFExporter();
    exporter.parse(
      inst.modelRoot,
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' });
        const ext = result instanceof ArrayBuffer ? 'glb' : 'gltf';
        const cleanName = (inst.proxyObj?.model3DMeta?.title || 'omniboard-3d-shape')
          .replace(/[^a-z0-9_-]+/gi, '_')
          .replace(/\.glb$|\.gltf$/i, '');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanName}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        if (this.onToast) {
          this.onToast(`⬇️ Exported ${cleanName}.${ext} — Drag & drop it onto any slide to reuse!`);
        }
      },
      { binary: true }
    );
  }

  initCrossSectionState(inst) {
    const { THREE } = window;
    const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 2.5);

    const ringGroup = new THREE.Group();
    const framePts = [
      new THREE.Vector3(-3.4, -3.4, 0),
      new THREE.Vector3(3.4, -3.4, 0),
      new THREE.Vector3(3.4, 3.4, 0),
      new THREE.Vector3(-3.4, 3.4, 0),
      new THREE.Vector3(-3.4, -3.4, 0)
    ];
    const borderGeom = new THREE.BufferGeometry().setFromPoints(framePts);
    const borderLine = new THREE.Line(
      borderGeom,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 })
    );
    const fillPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 6.8),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    ringGroup.add(borderLine, fillPlane);
    ringGroup.visible = false;
    inst.scene.add(ringGroup);

    inst.clipState = {
      enabled: false,
      axis: 'x',
      offset: 0.5,
      flipped: false,
      plane: clipPlane,
      helperGroup: ringGroup
    };
  }

  applyCrossSectionClipping(inst) {
    const { THREE } = window;
    const cs = inst.clipState;
    if (!cs) return;

    const sign = cs.flipped ? 1 : -1;
    if (cs.axis === 'x') {
      cs.plane.normal.set(sign, 0, 0);
      cs.helperGroup.rotation.set(0, Math.PI / 2, 0);
      cs.helperGroup.position.set(cs.offset, 0, 0);
    } else if (cs.axis === 'y') {
      cs.plane.normal.set(0, sign, 0);
      cs.helperGroup.rotation.set(Math.PI / 2, 0, 0);
      cs.helperGroup.position.set(0, cs.offset, 0);
    } else {
      cs.plane.normal.set(0, 0, sign);
      cs.helperGroup.rotation.set(0, 0, 0);
      cs.helperGroup.position.set(0, 0, cs.offset);
    }
    cs.plane.constant = -sign * cs.offset;
    cs.helperGroup.visible = cs.enabled;

    inst.renderer.localClippingEnabled = Boolean(cs.enabled);

    if (inst.modelRoot) {
      inst.modelRoot.traverse((child) => {
        if (child.isMesh && child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            m.side = THREE.DoubleSide;
            m.clippingPlanes = cs.enabled ? [cs.plane] : [];
            m.clipShadows = true;
            m.needsUpdate = true;
          });
        }
      });
    }
    inst.needsRender = true;
  }

  rebuildVectorAnalysisScene(inst) {
    const { THREE } = window;
    const vs = inst.vectorState;
    if (!vs) return;

    if (!vs.rootGroup) {
      vs.rootGroup = new THREE.Group();
      inst.scene.add(vs.rootGroup);
    }

    while (vs.rootGroup.children.length > 0) {
      const ch = vs.rootGroup.children.pop();
      vs.rootGroup.remove(ch);
    }

    const vA = new THREE.Vector3(vs.vecA.x, vs.vecA.y, vs.vecA.z);
    const vB = new THREE.Vector3(vs.vecB.x, vs.vecB.y, vs.vecB.z);
    const vSum = new THREE.Vector3().addVectors(vA, vB);
    const vCross = new THREE.Vector3().crossVectors(vA, vB);

    const magA = vA.length();
    const magB = vB.length();
    const magCross = vCross.length();
    const dotAB = vA.dot(vB);
    const cosTheta =
      magA > 1e-5 && magB > 1e-5 ? Math.max(-1, Math.min(1, dotAB / (magA * magB))) : 1;
    const thetaDeg = (Math.acos(cosTheta) * 180) / Math.PI;

    if (vs.showA && magA > 0.001) {
      vs.rootGroup.add(
        create3DVectorArrowGroup(vA, 0xf59e0b, '#fbbf24', `A (${vA.x}, ${vA.y}, ${vA.z})`)
      );
    }

    if (vs.showB && magB > 0.001) {
      vs.rootGroup.add(
        create3DVectorArrowGroup(vB, 0x06b6d4, '#22d3ee', `B (${vB.x}, ${vB.y}, ${vB.z})`)
      );
    }

    if (vs.showSum && vSum.length() > 0.001) {
      vs.rootGroup.add(
        create3DVectorArrowGroup(
          vSum,
          0x10b981,
          '#34d399',
          `A+B (${Number(vSum.x.toFixed(1))}, ${Number(vSum.y.toFixed(1))}, ${Number(vSum.z.toFixed(1))})`
        )
      );
      const guideMat = new THREE.LineDashedMaterial({
        color: 0x34d399,
        dashSize: 0.25,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.75
      });
      const g1 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([vA, vSum]), guideMat);
      g1.computeLineDistances();
      const g2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([vB, vSum]), guideMat);
      g2.computeLineDistances();
      vs.rootGroup.add(g1, g2);
    }

    if (vs.showCross) {
      if (magA > 0.001 && magB > 0.001) {
        const arcR = Math.min(2.2, Math.max(0.8, Math.min(magA, magB) * 0.42));
        const { group: abArc } = create3DAngleArcGroup(vA, vB, arcR, 0xc084fc, '#e9d5ff', 'θ=');
        vs.rootGroup.add(abArc);
      }

      if (magCross > 0.001) {
        vs.rootGroup.add(
          create3DVectorArrowGroup(
            vCross,
            0xa855f7,
            '#c084fc',
            `A×B (${Number(vCross.x.toFixed(1))}, ${Number(vCross.y.toFixed(1))}, ${Number(vCross.z.toFixed(1))})`
          )
        );

        const paraPositions = new Float32Array([
          0, 0, 0,
          vA.x, vA.y, vA.z,
          vSum.x, vSum.y, vSum.z,
          0, 0, 0,
          vSum.x, vSum.y, vSum.z,
          vB.x, vB.y, vB.z
        ]);
        const paraGeom = new THREE.BufferGeometry();
        paraGeom.setAttribute('position', new THREE.BufferAttribute(paraPositions, 3));
        const paraMat = new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        vs.rootGroup.add(new THREE.Mesh(paraGeom, paraMat));

        const borderLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([vA, vSum, vB]),
          new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.65 })
        );
        vs.rootGroup.add(borderLine);
      }
    }

    const targetMap = { A: vA, B: vB, sum: vSum, cross: vCross };
    const tv = targetMap[vs.angleTarget] || vA;
    const tvMag = tv.length();

    let alphaDeg = 0;
    let betaDeg = 0;
    let gammaDeg = 0;
    let planeElevationDeg = 0;

    if (tvMag > 0.001) {
      alphaDeg = (Math.acos(Math.max(-1, Math.min(1, tv.x / tvMag))) * 180) / Math.PI;
      betaDeg = (Math.acos(Math.max(-1, Math.min(1, tv.y / tvMag))) * 180) / Math.PI;
      gammaDeg = (Math.acos(Math.max(-1, Math.min(1, tv.z / tvMag))) * 180) / Math.PI;

      if (vs.showAxisAngles) {
        const rBase = Math.min(2.6, Math.max(0.9, tvMag * 0.38));
        const { group: arcX } = create3DAngleArcGroup(
          tv,
          new THREE.Vector3(1, 0, 0),
          rBase,
          0xef4444,
          '#fca5a5',
          'α='
        );
        const { group: arcY } = create3DAngleArcGroup(
          tv,
          new THREE.Vector3(0, 1, 0),
          rBase * 1.16,
          0x22c55e,
          '#86efac',
          'β='
        );
        const { group: arcZ } = create3DAngleArcGroup(
          tv,
          new THREE.Vector3(0, 0, 1),
          rBase * 1.32,
          0x3b82f6,
          '#93c5fd',
          'γ='
        );
        vs.rootGroup.add(arcX, arcY, arcZ);

        const boxSegs = [
          [new THREE.Vector3(tv.x, 0, 0), new THREE.Vector3(tv.x, 0, tv.z)],
          [new THREE.Vector3(0, 0, tv.z), new THREE.Vector3(tv.x, 0, tv.z)],
          [new THREE.Vector3(tv.x, 0, tv.z), new THREE.Vector3(tv.x, tv.y, tv.z)],
          [new THREE.Vector3(tv.x, 0, 0), new THREE.Vector3(tv.x, tv.y, 0)],
          [new THREE.Vector3(0, tv.y, 0), new THREE.Vector3(tv.x, tv.y, 0)],
          [new THREE.Vector3(tv.x, tv.y, 0), new THREE.Vector3(tv.x, tv.y, tv.z)],
          [new THREE.Vector3(0, tv.y, tv.z), new THREE.Vector3(tv.x, tv.y, tv.z)],
          [new THREE.Vector3(0, 0, tv.z), new THREE.Vector3(0, tv.y, tv.z)],
          [new THREE.Vector3(0, tv.y, 0), new THREE.Vector3(0, tv.y, tv.z)]
        ];
        const dashMat = new THREE.LineDashedMaterial({
          color: 0x94a3b8,
          dashSize: 0.2,
          gapSize: 0.15,
          transparent: true,
          opacity: 0.65
        });
        boxSegs.forEach(([p1, p2]) => {
          const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), dashMat);
          l.computeLineDistances();
          vs.rootGroup.add(l);
        });
      }

      if (vs.showPlaneAngles) {
        let projVec;
        let planeLabel;
        if (vs.projPlane === 'xy') {
          projVec = new THREE.Vector3(tv.x, tv.y, 0);
          planeLabel = 'XY';
        } else if (vs.projPlane === 'yz') {
          projVec = new THREE.Vector3(0, tv.y, tv.z);
          planeLabel = 'YZ';
        } else {
          projVec = new THREE.Vector3(tv.x, 0, tv.z);
          planeLabel = 'XZ';
        }

        const projLen = projVec.length();
        if (projLen > 0.001) {
          vs.rootGroup.add(
            create3DVectorArrowGroup(projVec, 0x38bdf8, '#7dd3fc', `Proj_${planeLabel}`)
          );

          const dropLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([tv, projVec]),
            new THREE.LineDashedMaterial({ color: 0xfacc15, dashSize: 0.22, gapSize: 0.14 })
          );
          dropLine.computeLineDistances();
          vs.rootGroup.add(dropLine);

          const triGeom = new THREE.BufferGeometry();
          triGeom.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
              [0, 0, 0, projVec.x, projVec.y, projVec.z, tv.x, tv.y, tv.z],
              3
            )
          );
          vs.rootGroup.add(
            new THREE.Mesh(
              triGeom,
              new THREE.MeshBasicMaterial({
                color: 0xfacc15,
                transparent: true,
                opacity: 0.15,
                side: THREE.DoubleSide,
                depthWrite: false
              })
            )
          );

          const arcRadius = Math.min(2.4, Math.max(0.9, projLen * 0.45));
          const { group: phiArc, angleDeg } = create3DAngleArcGroup(
            tv,
            projVec,
            arcRadius,
            0xfacc15,
            '#fde047',
            `φ_${planeLabel}=`
          );
          planeElevationDeg = angleDeg;
          vs.rootGroup.add(phiArc);
        } else {
          planeElevationDeg = 90.0;
        }
      }
    }

    const readoutEl = inst.cardEl.querySelector('[data-vec-readout]');
    if (readoutEl) {
      readoutEl.innerHTML = `
        <div><span style="color:#fbbf24;font-weight:800;">|A|</span> = ${magA.toFixed(2)} &nbsp;•&nbsp; <span style="color:#22d3ee;font-weight:800;">|B|</span> = ${magB.toFixed(2)} &nbsp;•&nbsp; <span style="color:#e9d5ff;font-weight:800;">θ_AB</span> = ${thetaDeg.toFixed(1)}°</div>
        <div><span style="color:#34d399;font-weight:800;">A · B</span> = ${dotAB.toFixed(2)} &nbsp;•&nbsp; <span style="color:#c084fc;font-weight:800;">|A × B|</span> = ${magCross.toFixed(2)}</div>
        <div><span style="color:#c084fc;font-weight:800;">A × B</span> = ${formatVectorEquationString(vCross)}</div>
        <div style="border-top:1px solid rgba(148,163,184,0.2);padding-top:2px;margin-top:1px;">
          <span style="color:#94a3b8;">Target (${vs.angleTarget}):</span>
          <span style="color:#fca5a5;">α=${alphaDeg.toFixed(1)}°</span>,
          <span style="color:#86efac;">β=${betaDeg.toFixed(1)}°</span>,
          <span style="color:#93c5fd;">γ=${gammaDeg.toFixed(1)}°</span>
          ${vs.showPlaneAngles ? ` • <span style="color:#fde047;">φ_${vs.projPlane.toUpperCase()}=${planeElevationDeg.toFixed(1)}°</span>` : ''}
        </div>
      `;
    }

    inst.needsRender = true;
  }

  renderOrientationGizmo(inst) {
    const { gizmoCanvas, camera } = inst;
    if (!gizmoCanvas || !camera) return;
    const ctx = gizmoCanvas.getContext('2d');
    const w = gizmoCanvas.width;
    const h = gizmoCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const armLen = 30;

    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.stroke();

    const { THREE } = window;
    const invQuat = camera.quaternion.clone().invert();

    const axes = [
      { label: 'X', dir: new THREE.Vector3(1, 0, 0), color: '#ef4444', snap: 'side' },
      { label: 'Y', dir: new THREE.Vector3(0, 1, 0), color: '#22c55e', snap: 'top' },
      { label: 'Z', dir: new THREE.Vector3(0, 0, 1), color: '#3b82f6', snap: 'front' },
      { label: '-X', dir: new THREE.Vector3(-1, 0, 0), color: '#7f1d1d', isNeg: true, snap: 'neg-side' },
      { label: '-Y', dir: new THREE.Vector3(0, -1, 0), color: '#14532d', isNeg: true, snap: 'neg-top' },
      { label: '-Z', dir: new THREE.Vector3(0, 0, -1), color: '#1e3a8a', isNeg: true, snap: 'neg-front' }
    ];

    const projected = axes.map((a) => {
      const v = a.dir.clone().applyQuaternion(invQuat);
      return {
        ...a,
        sx: cx + v.x * armLen,
        sy: cy - v.y * armLen,
        sz: v.z
      };
    });

    projected.sort((a, b) => a.sz - b.sz);
    inst.gizmoHitTargets = [];

    projected.forEach((p) => {
      if (!p.isNeg) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.sx, p.sy);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      const r = p.isNeg ? 6 : 8.5;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.stroke();

      if (!p.isNeg) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, p.sx, p.sy + 0.5);
      }

      inst.gizmoHitTargets.push({
        x: p.sx,
        y: p.sy,
        r: r + 3,
        snap: p.snap
      });
    });
  }

  async mountWebGLStageForProxy(proxyObj, sourceData = {}) {
    await this.ensureThreeJSLoaded();
    const { THREE } = window;
    const omniId = proxyObj.omniId;
    if (this.instances.has(omniId)) return;

    const title = sourceData.fileName || proxyObj.model3DMeta?.title || '3D Model';
    const cardEl = document.createElement('div');
    cardEl.className = 'omni-3d-card';
    cardEl.dataset.omniId = omniId;

    cardEl.innerHTML = `
      <div class="omni-3d-header">
        <span class="omni-3d-title" title="${title}">
          ${CUBE_SVG}
          <span>${title}</span>
        </span>
        <div class="omni-3d-controls">
          <button type="button" class="omni-3d-btn active" data-3d-act="mode-toggle" title="Switch between 3D Orbit Camera vs. Moving/Resizing Card on Board">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.orbit}<span>3D Orbit</span></span>
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="label-mode" title="Click directly on any 3D Face or Edge to type its label inline (or Double-Click any face/edge in Orbit mode!)">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.tag}<span>Label 3D</span></span>
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="shape-drawer" title="Spawn Parametric 3D Shapes with Knobs, Plot z = f(x,y) Equations &amp; Label Sides/Edges">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.cube}<span>Shapes &amp; Eq</span></span>
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="vector-drawer" title="Tasks 33 &amp; 34: 3D Vector Plotter, Cross Product &amp; Axis/Plane Angles">
            ↗ Vectors
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="slice-drawer" title="Task 32: Interactive 3D Cross-Section Clipping Plane Slider">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.scissors}<span>Slice</span></span>
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="wireframe" title="Toggle Wireframe Overlay">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.wireframe}<span>Wire</span></span>
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="autorotate" title="Toggle Auto-Turntable Rotation">
            ⟳ Spin
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="bg-toggle" title="Cycle 3D Stage Background">
            ◑ BG
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="export-glb" title="Export Generated / Labelled 3D Model as a Binary .GLB File for reuse on any slide!">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.download}<span>.GLB</span></span>
          </button>
          <button type="button" class="omni-3d-btn active" data-3d-act="stamp" style="font-weight:700;background:rgba(2,132,199,0.22);border-color:#38bdf8;color:#38bdf8;" title="Paste / Stamp Current 3D Viewport Angle onto Canvas as an Editable Image">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.clipboard}<span>Paste to Canvas</span></span>
          </button>
          <button type="button" class="omni-3d-btn danger" data-3d-act="delete" title="Remove 3D Viewer">
            ✕
          </button>
        </div>
      </div>
      <div class="omni-3d-viewport">
        <!-- Task 31: Blender Spatial Grid, Axes, Ticks & Reference Planes Bar -->
        <div class="omni-3d-spatial-bar">
          <button type="button" class="omni-3d-btn active" data-3d-spatial="grid" title="Toggle Blender Floor Sub-Grid">⊞ Grid</button>
          <button type="button" class="omni-3d-btn active" data-3d-spatial="axes" title="Toggle Colored X (Red), Y (Green), Z (Blue) Axes">XYZ Axes</button>
          <button type="button" class="omni-3d-btn active" data-3d-spatial="ticks" title="Toggle Coordinate Number Ticks along X/Y/Z Axes">± Ticks</button>
          <button type="button" class="omni-3d-btn plane-xy" data-3d-plane="xy" title="Toggle Translucent XY Coordinate Plane">XY</button>
          <button type="button" class="omni-3d-btn plane-xz" data-3d-plane="xz" title="Toggle Translucent XZ Floor Plane">XZ</button>
          <button type="button" class="omni-3d-btn plane-yz" data-3d-plane="yz" title="Toggle Translucent YZ Coordinate Plane">YZ</button>
        </div>

        <!-- Task 32: Interactive 3D Cross-Section Clipping Plane Slider Bar -->
        <div class="omni-3d-clip-bar hidden" data-clip-bar>
          <button type="button" class="omni-3d-btn" data-clip-toggle title="Enable / Disable Live Mesh Cross-Section Slicing">Slice: OFF</button>
          <button type="button" class="omni-3d-btn active" data-clip-axis="x" title="Slice along X-Axis">X</button>
          <button type="button" class="omni-3d-btn" data-clip-axis="y" title="Slice along Y-Axis">Y</button>
          <button type="button" class="omni-3d-btn" data-clip-axis="z" title="Slice along Z-Axis">Z</button>
          <button type="button" class="omni-3d-btn" data-clip-flip title="Flip Clipping Direction">⇄ Flip</button>
          <input type="range" class="omni-3d-clip-slider" data-clip-slider min="-5" max="5" step="0.05" value="0.5" title="Sweep Cross-Section Cut Plane" />
          <span data-clip-val style="font-family:var(--font-mono);min-width:36px;text-align:right;">+0.50</span>
        </div>

        <!-- NEW: 3D Parametric Shape Knobs, 3D Surface Equation z=f(x,y) & Side/Edge Text Studio -->
        <div class="omni-3d-shape-drawer hidden" data-shape-drawer>
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(148,163,184,0.2);padding-bottom:4px;">
            <span style="font-weight:800;color:#38bdf8;display:inline-flex;align-items:center;gap:5px;">${VECTOR_ICONS.cube}<span>3D Shape Knobs, Surface Eq &amp; Labels</span></span>
            <input type="color" data-shape-color value="#38bdf8" style="width:22px;height:18px;border:none;background:transparent;cursor:pointer;" title="3D Shape Color" />
          </div>

          <!-- Mode Switcher: Parametric Primitive vs. 3D Equation Surface z = f(x,y) -->
          <div class="omni-vec-row">
            <button type="button" class="omni-3d-btn active" data-shape-mode="primitive" style="flex:1;">Parametric Solid</button>
            <button type="button" class="omni-3d-btn" data-shape-mode="equation" style="flex:1;">ƒ(x,y) 3D Equation</button>
          </div>

          <!-- Parametric Primitive Controls -->
          <div data-primitive-panel style="display:flex;flex-direction:column;gap:6px;">
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3px;">
              <button type="button" class="omni-3d-btn active" data-prim-type="box"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.cube}<span>Box / Cube</span></span></button>
              <button type="button" class="omni-3d-btn" data-prim-type="cylinder"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.cylinder}<span>Cylinder</span></span></button>
              <button type="button" class="omni-3d-btn" data-prim-type="cone"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.cone}<span>Cone</span></span></button>
              <button type="button" class="omni-3d-btn" data-prim-type="sphere"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.sphere}<span>Sphere</span></span></button>
              <button type="button" class="omni-3d-btn" data-prim-type="prism">⬡ n-Prism</button>
              <button type="button" class="omni-3d-btn" data-prim-type="torus"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.torus}<span>Torus</span></span></button>
            </div>

            <div class="omni-knob-grid">
              <span>Width / R₁</span>
              <input type="range" data-knob="width" min="0.5" max="8" step="0.1" value="3.2" />
              <span data-knob-val="width">3.2</span>

              <span>Height (H)</span>
              <input type="range" data-knob="height" min="0.5" max="8" step="0.1" value="3.2" />
              <span data-knob-val="height">3.2</span>

              <span>Depth / R₂</span>
              <input type="range" data-knob="depth" min="0.5" max="8" step="0.1" value="3.2" />
              <span data-knob-val="depth">3.2</span>

              <span>Sides / Segs</span>
              <input type="range" data-knob="segments" min="3" max="64" step="1" value="24" />
              <span data-knob-val="segments">24</span>
            </div>

            <!-- Side / Face Text Texture Inputs & Edge Plaques -->
            <div style="border-top:1px solid rgba(148,163,184,0.2);padding-top:4px;display:flex;flex-direction:column;gap:4px;">
              <span style="font-size:10px;color:#94a3b8;font-weight:700;">Stamp Text Texture on Sides &amp; Edges (Exports in .GLB!):</span>
              <div class="omni-face-label-grid">
                <input type="text" class="omni-face-input" data-face-txt="front" placeholder="Front (+Z)" />
                <input type="text" class="omni-face-input" data-face-txt="back" placeholder="Back (-Z)" />
                <input type="text" class="omni-face-input" data-face-txt="top" placeholder="Top (+Y)" />
                <input type="text" class="omni-face-input" data-face-txt="bottom" placeholder="Bottom (-Y)" />
                <input type="text" class="omni-face-input" data-face-txt="right" placeholder="Right (+X)" />
                <input type="text" class="omni-face-input" data-face-txt="left" placeholder="Left (-X)" />
              </div>
              <div class="omni-face-label-grid">
                <input type="text" class="omni-face-input" data-edge-txt="a" placeholder="Edge a (Width)" />
                <input type="text" class="omni-face-input" data-edge-txt="b" placeholder="Edge b (Height)" />
                <input type="text" class="omni-face-input" data-edge-txt="c" placeholder="Edge c (Depth)" />
              </div>
            </div>
          </div>

          <!-- 3D Surface Equation z = f(x, y) Panel -->
          <div data-equation-panel class="hidden" style="display:flex;flex-direction:column;gap:6px;">
            <div class="omni-vec-row">
              <span style="font-family:var(--font-mono);font-weight:800;color:#38bdf8;">z =</span>
              <input type="text" class="omni-vec-eq-input" data-surf-eq value="0.2*(x^2 - y^2)" placeholder="e.g. 0.2*(x^2 - y^2) or sin(sqrt(x^2+y^2))" />
              <button type="button" class="omni-3d-btn active" data-surf-plot>Plot</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:3px;">
              <button type="button" class="omni-3d-btn" data-surf-preset="0.2*(x^2 - y^2)">Saddle</button>
              <button type="button" class="omni-3d-btn" data-surf-preset="0.18*(x^2 + y^2) - 3">Paraboloid</button>
              <button type="button" class="omni-3d-btn" data-surf-preset="1.8*sin(sqrt(x^2 + y^2))">Ripple Wave</button>
              <button type="button" class="omni-3d-btn" data-surf-preset="1.5*cos(0.6*x)*sin(0.6*y)">Egg Crate</button>
              <button type="button" class="omni-3d-btn" data-surf-preset="sqrt(max(0, 12 - x^2 - y^2))">Hemisphere</button>
              <button type="button" class="omni-3d-btn" data-surf-preset="sqrt(0.3*(x^2 + y^2)) - 2">Cone</button>
            </div>
          </div>
        </div>

        <!-- Tasks 33 & 34: 3D Vector Equation Plotter, Cross Product & Direction Cosine / Plane Angles Drawer -->
        <div class="omni-3d-vector-drawer hidden" data-vector-drawer>
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(148,163,184,0.2);padding-bottom:4px;">
            <span style="font-weight:800;color:#38bdf8;">↗ 3D Vector &amp; Angle Lab</span>
            <span style="font-size:9.5px;color:#94a3b8;">Type <code>3i+2j+4k</code> or x,y,z</span>
          </div>

          <div class="omni-vec-row">
            <button type="button" class="omni-3d-btn active" data-vec-toggle="A" style="border-color:#f59e0b;color:#fbbf24;" title="Show/Hide Vector A">A⃗</button>
            <input type="text" class="omni-vec-eq-input" data-vec-eq="A" value="3i + 4j + 2k" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="A:x" value="3" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="A:y" value="4" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="A:z" value="2" />
          </div>

          <div class="omni-vec-row">
            <button type="button" class="omni-3d-btn active" data-vec-toggle="B" style="border-color:#06b6d4;color:#22d3ee;" title="Show/Hide Vector B">B⃗</button>
            <input type="text" class="omni-vec-eq-input" data-vec-eq="B" value="-2i + 3j + 4k" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="B:x" value="-2" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="B:y" value="3" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="B:z" value="4" />
          </div>

          <div class="omni-vec-row" style="justify-content:space-between;">
            <button type="button" class="omni-3d-btn" data-vec-toggle="sum" style="flex:1;"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.plus}<span>A⃗ + B⃗ (Sum)</span></span></button>
            <button type="button" class="omni-3d-btn active" data-vec-toggle="cross" style="flex:1;"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.cross}<span>A⃗ × B⃗ (Cross)</span></span></button>
          </div>

          <div class="omni-vec-row" style="justify-content:space-between;border-top:1px solid rgba(148,163,184,0.18);padding-top:5px;">
            <span style="font-size:10px;color:#94a3b8;font-weight:700;">Angles For:</span>
            <div style="display:inline-flex;gap:3px;">
              <button type="button" class="omni-3d-btn active" data-angle-target="A">A⃗</button>
              <button type="button" class="omni-3d-btn" data-angle-target="B">B⃗</button>
              <button type="button" class="omni-3d-btn" data-angle-target="sum">A+B</button>
              <button type="button" class="omni-3d-btn" data-angle-target="cross">A×B</button>
            </div>
          </div>

          <div class="omni-vec-row" style="justify-content:space-between;">
            <button type="button" class="omni-3d-btn" data-vec-toggle="axisAngles">∠ α, β, γ Axes</button>
            <button type="button" class="omni-3d-btn" data-vec-toggle="planeAngles">Plane Proj</button>
            <div style="display:inline-flex;gap:2px;">
              <button type="button" class="omni-3d-btn active" data-proj-plane="xz">XZ</button>
              <button type="button" class="omni-3d-btn" data-proj-plane="xy">XY</button>
              <button type="button" class="omni-3d-btn" data-proj-plane="yz">YZ</button>
            </div>
          </div>

          <div class="omni-vec-readout" data-vec-readout></div>
          <button type="button" class="omni-3d-btn active" data-vec-act="paste-to-canvas" style="background:#0284c7;color:#fff;font-weight:700;margin-top:6px;width:100%;justify-content:center;height:24px;" title="Paste Current 3D Vector Plot Snapshot to Board Canvas">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.clipboard}<span>Paste Vectors to Canvas</span></span>
          </button>
        </div>

        <!-- Task 31: Interactive Blender-Style Top-Right Orientation Gizmo -->
        <canvas class="omni-3d-gizmo-canvas" width="86" height="86" title="Click X, Y, or Z orb to snap camera view"></canvas>

        <!-- Floating Inline 3D Raycast Face/Edge Label Input -->
        <div class="omni-3d-inline-labeler hidden" data-inline-labeler>
          <span class="omni-3d-inline-badge" data-inline-badge>Face: Front</span>
          <input type="text" class="omni-3d-inline-input" data-inline-input placeholder="Type label..." autocomplete="off" />
          <button type="button" class="omni-3d-btn active" data-inline-save title="Apply Label (Enter)">✓</button>
          <button type="button" class="omni-3d-btn danger" data-inline-clear title="Clear Label (Del)">✕</button>
        </div>

        <span class="omni-3d-stats" data-3d-stats>3D Stage Ready (Double-click any face/edge to label)</span>

        <div class="omni-3d-axis-bar">
          <button type="button" class="omni-3d-btn" data-3d-cam="front">Front</button>
          <button type="button" class="omni-3d-btn" data-3d-cam="side">Side</button>
          <button type="button" class="omni-3d-btn" data-3d-cam="top">Top</button>
          <button type="button" class="omni-3d-btn" data-3d-cam="iso">Iso</button>
        </div>
      </div>
    `;

    document.body.appendChild(cardEl);
    const viewportEl = cardEl.querySelector('.omni-3d-viewport');
    const statsEl = cardEl.querySelector('[data-3d-stats]');
    const gizmoCanvas = cardEl.querySelector('.omni-3d-gizmo-canvas');

    ['wheel', 'contextmenu'].forEach((evName) => {
      viewportEl.addEventListener(evName, (e) => {
        if (!cardEl.classList.contains('pass-through-mode')) {
          e.stopPropagation();
        }
      });
    });

    const headerEl = cardEl.querySelector('.omni-3d-header');
    const clipBarEl = cardEl.querySelector('[data-clip-bar]');
    const vectorDrawerEl = cardEl.querySelector('[data-vector-drawer]');
    const shapeDrawerEl = cardEl.querySelector('[data-shape-drawer]');
    const inlineLabelerEl = cardEl.querySelector('[data-inline-labeler]');
    [headerEl, clipBarEl, vectorDrawerEl, shapeDrawerEl, inlineLabelerEl].forEach((panel) => {
      if (!panel) return;
      ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'click', 'dblclick', 'keydown', 'keyup', 'wheel'].forEach(
        (evName) => {
          panel.addEventListener(evName, (e) => e.stopPropagation());
        }
      );
    });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 920 / 606, 0.05, 2000);
    camera.position.set(8.2, 6.4, 10.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(920, 606);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    viewportEl.insertBefore(renderer.domElement, viewportEl.firstChild);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.95);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(8, 14, 10);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    fillLight.position.set(-8, -6, -8);
    scene.add(fillLight);

    const spatialRef = this.buildBlenderSpatialReferenceGroup();
    scene.add(spatialRef.root);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.screenSpacePanning = true;

    const ensureOrbitReleased = (e) => {
      if (e.type === 'pointermove' && e.buttons === 0 && controls.enabled) {
        try {
          renderer.domElement.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        } catch (_) {}
      }
    };
    window.addEventListener('pointermove', ensureOrbitReleased, { passive: true });

    const inst = {
      omniId,
      proxyObj,
      cardEl,
      viewportEl,
      statsEl,
      gizmoCanvas,
      gizmoHitTargets: [],
      renderer,
      scene,
      camera,
      controls,
      ensureOrbitReleased,
      spatialRef,
      modelRoot: null,
      wireframe: false,
      bgMode: 0,
      interactMode: 'orbit',
      rafId: null,
      needsRender: true,
      shapeState: {
        mode: 'primitive', // 'primitive' | 'equation'
        shapeType: 'box', // 'box' | 'cylinder' | 'cone' | 'sphere' | 'prism' | 'torus'
        width: 3.2,
        height: 3.2,
        depth: 3.2,
        segments: 24,
        color: '#38bdf8',
        faceLabels: { front: '', back: '', top: '', bottom: '', right: '', left: '' },
        edgeLabels: { a: '', b: '', c: '' },
        customPins: [],
        isProcedural: Boolean(sourceData.emptySpaceOnly),
        equationExpr: '0.2*(x^2 - y^2)',
        eqRange: 5
      },
      vectorState: {
        active: false,
        vecA: { x: 3, y: 4, z: 2 },
        vecB: { x: -2, y: 3, z: 4 },
        showA: true,
        showB: true,
        showSum: false,
        showCross: true,
        angleTarget: 'A',
        showAxisAngles: true,
        showPlaneAngles: false,
        projPlane: 'xz',
        rootGroup: null
      }
    };

    inst.sourceData = sourceData;
    this.instances.set(omniId, inst);
    this.initCrossSectionState(inst);

    let lastCamBroadcast = 0;
    const request3DRender = () => {
      inst.needsRender = true;
      if (!this.isApplyingRemote3D) {
        const now = performance.now();
        if (now - lastCamBroadcast > 36) {
          lastCamBroadcast = now;
          this.broadcast3DInstanceState(inst, 'camera');
        }
      }
    };
    controls.addEventListener('change', request3DRender);

    if (!sourceData.emptySpaceOnly) {
      await this.parseAndCenterMesh(inst, sourceData);
    } else {
      this.rebuildProceduralShapeOrSurface(inst);
      if (statsEl) {
        statsEl.textContent = '3D Studio [-10, +10] • Adjust Knobs, Plot Equations, or Export .GLB';
      }
    }

    if (sourceData.autoOpenShapeDrawer) {
      shapeDrawerEl?.classList.remove('hidden');
      cardEl.querySelector('[data-3d-act="shape-drawer"]')?.classList.add('active');
    }

    const animateLoop = () => {
      if (!this.instances.has(omniId)) return;
      inst.rafId = requestAnimationFrame(animateLoop);
      const updated = controls.update();
      if (inst.needsRender || updated || controls.autoRotate) {
        renderer.render(scene, camera);
        this.renderOrientationGizmo(inst);
        inst.needsRender = false;
      }
    };
    animateLoop();

    this.bindCardToolbarActions(inst);
    this.syncSingleInstanceTransform(inst);
  }

  async parseAndCenterMesh(inst, sourceData) {
    const { THREE } = window;
    const { ext, arrayBuffer } = sourceData;
    let loadedObject = null;

    if (arrayBuffer && (ext === 'glb' || ext === 'gltf')) {
      const loader = new THREE.GLTFLoader();
      if (THREE.DRACOLoader) {
        const draco = new THREE.DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');
        loader.setDRACOLoader(draco);
      }
      loadedObject = await new Promise((resolve, reject) => {
        loader.parse(
          arrayBuffer,
          '',
          (gltf) => resolve(gltf.scene || gltf.scenes?.[0]),
          (err) => reject(err)
        );
      });
    } else if (arrayBuffer && ext === 'obj') {
      const text = new TextDecoder().decode(arrayBuffer);
      const loader = new THREE.OBJLoader();
      loadedObject = loader.parse(text);
    } else if (arrayBuffer && ext === 'stl') {
      const loader = new THREE.STLLoader();
      const geom = loader.parse(arrayBuffer);
      geom.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.35,
        metalness: 0.15,
        side: THREE.DoubleSide
      });
      loadedObject = new THREE.Mesh(geom, mat);
    } else {
      this.rebuildProceduralShapeOrSurface(inst);
      return;
    }

    if (!loadedObject) return;

    const box = new THREE.Box3().setFromObject(loadedObject);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 5.0 / maxDim;

    loadedObject.scale.setScalar(scale);
    loadedObject.position.sub(center.multiplyScalar(scale));

    let vertexCount = 0;
    let triCount = 0;
    loadedObject.traverse((child) => {
      if (child.isMesh && child.geometry) {
        if (!child.geometry.attributes.normal) {
          child.geometry.computeVertexNormals();
        }
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            m.side = THREE.DoubleSide;
          });
        }
        const posAttr = child.geometry.attributes.position;
        if (posAttr) vertexCount += posAttr.count;
        if (child.geometry.index) {
          triCount += Math.round(child.geometry.index.count / 3);
        } else if (posAttr) {
          triCount += Math.round(posAttr.count / 3);
        }
      }
    });

    inst.scene.add(loadedObject);
    inst.modelRoot = loadedObject;
    if (inst.statsEl) {
      inst.statsEl.textContent = `${triCount.toLocaleString()} tris • ${vertexCount.toLocaleString()} verts • XYZ [-10, +10]`;
    }
    inst.needsRender = true;
  }

  snapCameraToPreset(inst, view) {
    const { controls, camera } = inst;
    const dist = Math.max(6, camera.position.length() || 12);
    controls.target.set(0, 0, 0);
    if (view === 'front') camera.position.set(0, 0, dist);
    else if (view === 'neg-front') camera.position.set(0, 0, -dist);
    else if (view === 'side') camera.position.set(dist, 0, 0);
    else if (view === 'neg-side') camera.position.set(-dist, 0, 0);
    else if (view === 'top') camera.position.set(0, dist, 0.01);
    else if (view === 'neg-top') camera.position.set(0, -dist, 0.01);
    else camera.position.set(8.2, 6.4, 10.2);
    controls.update();
    inst.needsRender = true;
  }

  bindCardToolbarActions(inst) {
    const { cardEl, controls, proxyObj, spatialRef, gizmoCanvas } = inst;
    const clipBarEl = cardEl.querySelector('[data-clip-bar]');
    const vectorDrawerEl = cardEl.querySelector('[data-vector-drawer]');
    const shapeDrawerEl = cardEl.querySelector('[data-shape-drawer]');
    const sliceDrawerBtn = cardEl.querySelector('[data-3d-act="slice-drawer"]');
    const vecDrawerBtn = cardEl.querySelector('[data-3d-act="vector-drawer"]');
    const shapeDrawerBtn = cardEl.querySelector('[data-3d-act="shape-drawer"]');

    // Task 31: Spatial Grid, XYZ Axes, Ticks & Reference Plane Toggles
    cardEl.querySelectorAll('[data-3d-spatial]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.getAttribute('data-3d-spatial');
        if (key === 'grid') {
          spatialRef.gridGroup.visible = !spatialRef.gridGroup.visible;
          btn.classList.toggle('active', spatialRef.gridGroup.visible);
        } else if (key === 'axes') {
          spatialRef.axesGroup.visible = !spatialRef.axesGroup.visible;
          btn.classList.toggle('active', spatialRef.axesGroup.visible);
        } else if (key === 'ticks') {
          spatialRef.ticksGroup.visible = !spatialRef.ticksGroup.visible;
          btn.classList.toggle('active', spatialRef.ticksGroup.visible);
        }
        inst.needsRender = true;
      });
    });

    cardEl.querySelectorAll('[data-3d-plane]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const planeKey = btn.getAttribute('data-3d-plane');
        const planeMesh = spatialRef.planes[planeKey];
        if (planeMesh) {
          planeMesh.visible = !planeMesh.visible;
          btn.classList.toggle('active', planeMesh.visible);
          inst.needsRender = true;
        }
      });
    });

    if (gizmoCanvas) {
      gizmoCanvas.addEventListener('click', (e) => {
        e.stopPropagation();
        const rect = gizmoCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        for (let i = inst.gizmoHitTargets.length - 1; i >= 0; i -= 1) {
          const t = inst.gizmoHitTargets[i];
          if (Math.hypot(x - t.x, y - t.y) <= t.r) {
            this.snapCameraToPreset(inst, t.snap);
            return;
          }
        }
      });
    }

    // Interactive 3D Raycast Click-on-Face & Click-on-Edge Labeling
    const labelModeBtn = cardEl.querySelector('[data-3d-act="label-mode"]');
    const inlineLabelerEl = cardEl.querySelector('[data-inline-labeler]');
    const inlineBadgeEl = cardEl.querySelector('[data-inline-badge]');
    const inlineInputEl = cardEl.querySelector('[data-inline-input]');
    const inlineSaveBtn = cardEl.querySelector('[data-inline-save]');
    const inlineClearBtn = cardEl.querySelector('[data-inline-clear]');

    inst.labelModeActive = false;
    inst.pendingRaycastTarget = null;

    labelModeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      inst.labelModeActive = !inst.labelModeActive;
      labelModeBtn.classList.toggle('active', inst.labelModeActive);
      inst.viewportEl.style.cursor = inst.labelModeActive ? 'crosshair' : 'grab';
      if (!inst.labelModeActive) {
        inlineLabelerEl?.classList.add('hidden');
      } else if (this.onToast) {
        this.onToast('Click any 3D Face or Edge to type its label inline!');
      }
    });

    const openInlineLabelerForRaycast = (clientX, clientY) => {
      if (!inst.modelRoot) return;
      const { THREE } = window;
      const vpRect = inst.viewportEl.getBoundingClientRect();
      const relX = clientX - vpRect.left;
      const relY = clientY - vpRect.top;
      const ndc = new THREE.Vector2(
        (relX / vpRect.width) * 2 - 1,
        -(relY / vpRect.height) * 2 + 1
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, inst.camera);

      const meshes = [];
      inst.modelRoot.traverse((ch) => {
        if (ch.isMesh) meshes.push(ch);
      });
      const hits = raycaster.intersectObjects(meshes, false);
      if (!hits || hits.length === 0) {
        inlineLabelerEl?.classList.add('hidden');
        return;
      }

      const hit = hits[0];
      const pt = hit.point.clone();
      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
        : new THREE.Vector3(0, 1, 0);

      const ss = inst.shapeState;
      const isPrim = ss.isProcedural && ss.mode === 'primitive';
      let targetSpec = null;

      if (isPrim) {
        const hw = (Number(ss.width) || 3.2) * 0.5;
        const hh = (Number(ss.height) || 3.2) * 0.5;
        const hd = (Number(ss.depth) || 3.2) * 0.5;
        const edgeTol = 0.42;

        const nearX = Math.abs(Math.abs(pt.x) - hw) < edgeTol;
        const nearY = Math.abs(Math.abs(pt.y) - hh) < edgeTol;
        const nearZ = Math.abs(Math.abs(pt.z) - hd) < edgeTol;

        // If user clicked near an edge where 2 boundaries meet, target that Edge (a, b, or c)!
        if (nearY && nearZ && !nearX) {
          targetSpec = { kind: 'edge', key: 'a', label: 'Edge a (Width)', current: ss.edgeLabels.a };
        } else if (nearX && nearZ && !nearY) {
          targetSpec = { kind: 'edge', key: 'b', label: 'Edge b (Height)', current: ss.edgeLabels.b };
        } else if (nearX && nearY && !nearZ) {
          targetSpec = { kind: 'edge', key: 'c', label: 'Edge c (Depth)', current: ss.edgeLabels.c };
        } else {
          // Otherwise map the dominant surface normal to the corresponding Face texture!
          const ax = Math.abs(normal.x);
          const ay = Math.abs(normal.y);
          const az = Math.abs(normal.z);
          let faceKey = 'front';
          let faceTitle = 'Front (+Z)';
          if (ay >= ax && ay >= az) {
            faceKey = normal.y >= 0 ? 'top' : 'bottom';
            faceTitle = normal.y >= 0 ? 'Top (+Y)' : 'Bottom (-Y)';
          } else if (ax >= ay && ax >= az) {
            faceKey = normal.x >= 0 ? 'right' : 'left';
            faceTitle = normal.x >= 0 ? 'Right (+X)' : 'Left (-X)';
          } else {
            faceKey = normal.z >= 0 ? 'front' : 'back';
            faceTitle = normal.z >= 0 ? 'Front (+Z)' : 'Back (-Z)';
          }
          targetSpec = {
            kind: 'face',
            key: faceKey,
            label: `Face: ${faceTitle}`,
            current: ss.faceLabels[faceKey] || ''
          };
        }
      } else {
        // Imported .glb/.obj/.stl mesh or 3D Equation Surface: stamp or edit a 3D Surface Plaque!
        const existingPlaque = hit.object.userData?.isEdgePlaque ? hit.object : null;
        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          normal
        );
        targetSpec = {
          kind: 'pin',
          existingMesh: existingPlaque,
          position: pt.clone().addScaledVector(normal, 0.08),
          quaternion: quat,
          label: '3D Surface Plaque',
          current: existingPlaque?.userData?.labelText || ''
        };
      }

      inst.pendingRaycastTarget = targetSpec;
      if (inlineBadgeEl) inlineBadgeEl.textContent = targetSpec.label;
      if (inlineInputEl) inlineInputEl.value = targetSpec.current || '';

      const clampedX = Math.max(95, Math.min(vpRect.width - 95, relX));
      const clampedY = Math.max(44, Math.min(vpRect.height - 20, relY));
      inlineLabelerEl.style.left = `${Math.round(clampedX)}px`;
      inlineLabelerEl.style.top = `${Math.round(clampedY)}px`;
      inlineLabelerEl.classList.remove('hidden');
      setTimeout(() => {
        inlineInputEl?.focus();
        inlineInputEl?.select();
      }, 15);
    };

    const commitInlineRaycastLabel = (clearValue = false) => {
      const target = inst.pendingRaycastTarget;
      if (!target) return;
      const val = clearValue ? '' : (inlineInputEl?.value || '').trim();
      const ss = inst.shapeState;

      if (target.kind === 'face') {
        ss.faceLabels[target.key] = val;
        const drawerInp = cardEl.querySelector(`[data-face-txt="${target.key}"]`);
        if (drawerInp) drawerInp.value = val;
        this.rebuildProceduralShapeOrSurface(inst);
      } else if (target.kind === 'edge') {
        ss.edgeLabels[target.key] = val;
        const drawerInp = cardEl.querySelector(`[data-edge-txt="${target.key}"]`);
        if (drawerInp) drawerInp.value = val;
        this.rebuildProceduralShapeOrSurface(inst);
      } else if (target.kind === 'pin') {
        if (target.existingMesh && inst.modelRoot) {
          inst.modelRoot.remove(target.existingMesh);
        }
        if (val && inst.modelRoot) {
          const plaque = create3DEdgeLabelPlaqueMesh(val, target.position);
          if (plaque) {
            plaque.quaternion.copy(target.quaternion);
            plaque.userData.labelText = val;
            inst.modelRoot.add(plaque);
            ss.customPins.push({
              id: Date.now(),
              text: val,
              position: target.position,
              quaternion: target.quaternion
            });
          }
        }
        inst.needsRender = true;
      }

      inlineLabelerEl?.classList.add('hidden');
      inst.pendingRaycastTarget = null;
    };

    inlineSaveBtn?.addEventListener('click', () => commitInlineRaycastLabel(false));
    inlineClearBtn?.addEventListener('click', () => commitInlineRaycastLabel(true));
    inlineInputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitInlineRaycastLabel(false);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        inlineLabelerEl?.classList.add('hidden');
      }
    });

    // Double-click any 3D face or edge in Orbit mode (or single-click when Label 3D is active)
    inst.renderer.domElement.addEventListener('dblclick', (e) => {
      if (inst.interactMode !== 'orbit') return;
      e.preventDefault();
      e.stopPropagation();
      openInlineLabelerForRaycast(e.clientX, e.clientY);
    });

    let downPos = null;
    inst.renderer.domElement.addEventListener('pointerdown', (e) => {
      if (e.button === 0) {
        downPos = { x: e.clientX, y: e.clientY };
      }
    });
    inst.renderer.domElement.addEventListener('pointerup', (e) => {
      if (!inst.labelModeActive || !downPos || e.button !== 0) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist <= 5) {
        openInlineLabelerForRaycast(e.clientX, e.clientY);
      }
    });

    // 3D Shape Studio & Equation Surface Drawer Controls
    shapeDrawerBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willShow = shapeDrawerEl.classList.contains('hidden');
      shapeDrawerEl.classList.toggle('hidden', !willShow);
      shapeDrawerBtn.classList.toggle('active', willShow);
      if (willShow) {
        vectorDrawerEl?.classList.add('hidden');
        vecDrawerBtn?.classList.remove('active');
        clipBarEl?.classList.add('hidden');
        sliceDrawerBtn?.classList.remove('active');
        inst.shapeState.isProcedural = true;
        if (!inst.modelRoot) {
          this.rebuildProceduralShapeOrSurface(inst);
        }
      }
    });

    const primPanel = cardEl.querySelector('[data-primitive-panel]');
    const eqPanel = cardEl.querySelector('[data-equation-panel]');

    cardEl.querySelectorAll('[data-shape-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-shape-mode');
        inst.shapeState.mode = mode;
        cardEl.querySelectorAll('[data-shape-mode]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        if (mode === 'equation') {
          primPanel?.classList.add('hidden');
          eqPanel?.classList.remove('hidden');
        } else {
          eqPanel?.classList.add('hidden');
          primPanel?.classList.remove('hidden');
        }
        this.rebuildProceduralShapeOrSurface(inst);
      });
    });

    cardEl.querySelectorAll('[data-prim-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        inst.shapeState.shapeType = btn.getAttribute('data-prim-type');
        cardEl.querySelectorAll('[data-prim-type]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        if (inst.shapeState.shapeType === 'prism' && inst.shapeState.segments > 12) {
          inst.shapeState.segments = 6;
          const segSlider = cardEl.querySelector('[data-knob="segments"]');
          const segVal = cardEl.querySelector('[data-knob-val="segments"]');
          if (segSlider) segSlider.value = '6';
          if (segVal) segVal.textContent = '6';
        }
        this.rebuildProceduralShapeOrSurface(inst);
      });
    });

    cardEl.querySelectorAll('[data-knob]').forEach((slider) => {
      slider.addEventListener('input', (e) => {
        const key = slider.getAttribute('data-knob');
        const val = parseFloat(e.target.value);
        inst.shapeState[key] = val;
        const readout = cardEl.querySelector(`[data-knob-val="${key}"]`);
        if (readout) readout.textContent = String(val);
        this.rebuildProceduralShapeOrSurface(inst);
      });
    });

    cardEl.querySelector('[data-shape-color]')?.addEventListener('input', (e) => {
      inst.shapeState.color = e.target.value;
      this.rebuildProceduralShapeOrSurface(inst);
    });

    cardEl.querySelectorAll('[data-face-txt]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const faceKey = inp.getAttribute('data-face-txt');
        inst.shapeState.faceLabels[faceKey] = e.target.value;
        this.rebuildProceduralShapeOrSurface(inst);
      });
    });

    cardEl.querySelectorAll('[data-edge-txt]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const edgeKey = inp.getAttribute('data-edge-txt');
        inst.shapeState.edgeLabels[edgeKey] = e.target.value;
        this.rebuildProceduralShapeOrSurface(inst);
      });
    });

    const surfEqInput = cardEl.querySelector('[data-surf-eq]');
    cardEl.querySelector('[data-surf-plot]')?.addEventListener('click', () => {
      if (surfEqInput) {
        inst.shapeState.equationExpr = surfEqInput.value;
        this.rebuildProceduralShapeOrSurface(inst);
      }
    });
    surfEqInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        inst.shapeState.equationExpr = surfEqInput.value;
        this.rebuildProceduralShapeOrSurface(inst);
      }
    });

    cardEl.querySelectorAll('[data-surf-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const expr = btn.getAttribute('data-surf-preset');
        inst.shapeState.equationExpr = expr;
        if (surfEqInput) surfEqInput.value = expr;
        this.rebuildProceduralShapeOrSurface(inst);
      });
    });

    // Export .GLB Button
    cardEl.querySelector('[data-3d-act="export-glb"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.exportActiveModelAsGLB(inst);
    });

    // Task 32: Cross-Section Clipping Bar Controls
    sliceDrawerBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willShow = clipBarEl.classList.contains('hidden');
      clipBarEl.classList.toggle('hidden', !willShow);
      sliceDrawerBtn.classList.toggle('active', willShow);
      if (willShow) {
        vectorDrawerEl?.classList.add('hidden');
        vecDrawerBtn?.classList.remove('active');
        shapeDrawerEl?.classList.add('hidden');
        shapeDrawerBtn?.classList.remove('active');
        if (!inst.clipState.enabled) {
          inst.clipState.enabled = true;
          const toggleBtn = cardEl.querySelector('[data-clip-toggle]');
          if (toggleBtn) {
            toggleBtn.classList.add('active');
            toggleBtn.textContent = 'Slice: ON';
          }
          this.applyCrossSectionClipping(inst);
        }
      }
    });

    const clipToggleBtn = cardEl.querySelector('[data-clip-toggle]');
    clipToggleBtn?.addEventListener('click', () => {
      inst.clipState.enabled = !inst.clipState.enabled;
      clipToggleBtn.classList.toggle('active', inst.clipState.enabled);
      clipToggleBtn.textContent = inst.clipState.enabled ? 'Slice: ON' : 'Slice: OFF';
      this.applyCrossSectionClipping(inst);
    });

    cardEl.querySelectorAll('[data-clip-axis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        inst.clipState.axis = btn.getAttribute('data-clip-axis');
        cardEl.querySelectorAll('[data-clip-axis]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.applyCrossSectionClipping(inst);
      });
    });

    const clipFlipBtn = cardEl.querySelector('[data-clip-flip]');
    clipFlipBtn?.addEventListener('click', () => {
      inst.clipState.flipped = !inst.clipState.flipped;
      clipFlipBtn.classList.toggle('active', inst.clipState.flipped);
      this.applyCrossSectionClipping(inst);
    });

    const clipSlider = cardEl.querySelector('[data-clip-slider]');
    const clipValEl = cardEl.querySelector('[data-clip-val]');
    clipSlider?.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value) || 0;
      inst.clipState.offset = val;
      if (clipValEl) {
        clipValEl.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(2)}`;
      }
      if (!inst.clipState.enabled) {
        inst.clipState.enabled = true;
        if (clipToggleBtn) {
          clipToggleBtn.classList.add('active');
          clipToggleBtn.textContent = 'Slice: ON';
        }
      }
      this.applyCrossSectionClipping(inst);
    });

    // Tasks 33 & 34: 3D Vector Lab & Angles Drawer Controls
    vecDrawerBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willShow = vectorDrawerEl.classList.contains('hidden');
      vectorDrawerEl.classList.toggle('hidden', !willShow);
      vecDrawerBtn.classList.toggle('active', willShow);
      if (willShow) {
        clipBarEl?.classList.add('hidden');
        sliceDrawerBtn?.classList.remove('active');
        shapeDrawerEl?.classList.add('hidden');
        shapeDrawerBtn?.classList.remove('active');
        this.rebuildVectorAnalysisScene(inst);
      }
    });

    const syncInputsFromVectorState = (vecKey) => {
      const v = vecKey === 'A' ? inst.vectorState.vecA : inst.vectorState.vecB;
      const eqIn = cardEl.querySelector(`[data-vec-eq="${vecKey}"]`);
      if (eqIn && document.activeElement !== eqIn) {
        eqIn.value = formatVectorEquationString(v);
      }
      ['x', 'y', 'z'].forEach((axis) => {
        const numIn = cardEl.querySelector(`[data-vec-comp="${vecKey}:${axis}"]`);
        if (numIn && document.activeElement !== numIn) {
          numIn.value = String(v[axis]);
        }
      });
    };

    ['A', 'B'].forEach((vecKey) => {
      const eqIn = cardEl.querySelector(`[data-vec-eq="${vecKey}"]`);
      eqIn?.addEventListener('input', (e) => {
        const targetVec = vecKey === 'A' ? inst.vectorState.vecA : inst.vectorState.vecB;
        const parsed = parseVectorEquationString(e.target.value, targetVec);
        targetVec.x = parsed.x;
        targetVec.y = parsed.y;
        targetVec.z = parsed.z;
        syncInputsFromVectorState(vecKey);
        this.rebuildVectorAnalysisScene(inst);
      });

      ['x', 'y', 'z'].forEach((axis) => {
        const numIn = cardEl.querySelector(`[data-vec-comp="${vecKey}:${axis}"]`);
        numIn?.addEventListener('input', (e) => {
          const val = parseFloat(e.target.value);
          const targetVec = vecKey === 'A' ? inst.vectorState.vecA : inst.vectorState.vecB;
          targetVec[axis] = Number.isFinite(val) ? val : 0;
          syncInputsFromVectorState(vecKey);
          this.rebuildVectorAnalysisScene(inst);
        });
      });
    });

    cardEl.querySelectorAll('[data-vec-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-vec-toggle');
        const vs = inst.vectorState;
        if (k === 'A') vs.showA = !vs.showA;
        else if (k === 'B') vs.showB = !vs.showB;
        else if (k === 'sum') vs.showSum = !vs.showSum;
        else if (k === 'cross') vs.showCross = !vs.showCross;
        else if (k === 'axisAngles') vs.showAxisAngles = !vs.showAxisAngles;
        else if (k === 'planeAngles') {
          vs.showPlaneAngles = !vs.showPlaneAngles;
          if (vs.showPlaneAngles && spatialRef.planes[vs.projPlane]) {
            spatialRef.planes[vs.projPlane].visible = true;
            cardEl.querySelector(`[data-3d-plane="${vs.projPlane}"]`)?.classList.add('active');
          }
        }
        const isNowOn =
          k === 'A'
            ? vs.showA
            : k === 'B'
            ? vs.showB
            : k === 'sum'
            ? vs.showSum
            : k === 'cross'
            ? vs.showCross
            : k === 'axisAngles'
            ? vs.showAxisAngles
            : vs.showPlaneAngles;
        btn.classList.toggle('active', isNowOn);
        this.rebuildVectorAnalysisScene(inst);
      });
    });

    cardEl.querySelectorAll('[data-angle-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        inst.vectorState.angleTarget = btn.getAttribute('data-angle-target');
        cardEl.querySelectorAll('[data-angle-target]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.rebuildVectorAnalysisScene(inst);
      });
    });

    cardEl.querySelectorAll('[data-proj-plane]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pKey = btn.getAttribute('data-proj-plane');
        inst.vectorState.projPlane = pKey;
        cardEl.querySelectorAll('[data-proj-plane]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        if (!inst.vectorState.showPlaneAngles) {
          inst.vectorState.showPlaneAngles = true;
          cardEl.querySelector('[data-vec-toggle="planeAngles"]')?.classList.add('active');
        }
        ['xy', 'xz', 'yz'].forEach((pk) => {
          if (spatialRef.planes[pk]) {
            spatialRef.planes[pk].visible = pk === pKey;
            cardEl
              .querySelector(`[data-3d-plane="${pk}"]`)
              ?.classList.toggle('active', pk === pKey);
          }
        });
        this.rebuildVectorAnalysisScene(inst);
      });
    });

    cardEl.querySelector('[data-3d-act="mode-toggle"]')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const nextMode = inst.interactMode === 'orbit' ? 'board' : 'orbit';
      inst.interactMode = nextMode;
      if (nextMode === 'board') {
        controls.enabled = false;
        cardEl.classList.add('pass-through-mode');
        btn.classList.remove('active');
        btn.textContent = '✥ Move Card';
        store.setState({ activeTool: 'select' }, 'tool:changed');
        this.canvas.setActiveObject(proxyObj);
        this.canvas.requestRenderAll();
      } else {
        controls.enabled = true;
        cardEl.classList.remove('pass-through-mode');
        btn.classList.add('active');
        btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.orbit}<span>3D Orbit</span></span>`;
      }
    });

    cardEl.querySelector('[data-3d-act="wireframe"]')?.addEventListener('click', (e) => {
      inst.wireframe = !inst.wireframe;
      e.currentTarget.classList.toggle('active', inst.wireframe);
      if (inst.modelRoot) {
        inst.modelRoot.traverse((child) => {
          if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              m.wireframe = inst.wireframe;
            });
          }
        });
      }
      inst.needsRender = true;
    });

    cardEl.querySelector('[data-3d-act="autorotate"]')?.addEventListener('click', (e) => {
      controls.autoRotate = !controls.autoRotate;
      controls.autoRotateSpeed = 2.5;
      e.currentTarget.classList.toggle('active', controls.autoRotate);
      inst.needsRender = true;
    });

    cardEl.querySelector('[data-3d-act="bg-toggle"]')?.addEventListener('click', () => {
      inst.bgMode = (inst.bgMode + 1) % 3;
      if (inst.bgMode === 0) {
        inst.viewportEl.style.background =
          'radial-gradient(circle at center, #222938 0%, #11151f 100%)';
        cardEl.style.background = '#111622';
      } else if (inst.bgMode === 1) {
        inst.viewportEl.style.background =
          'radial-gradient(circle at center, #ffffff 0%, #cbd5e1 100%)';
        cardEl.style.background = '#f8fafc';
      } else {
        inst.viewportEl.style.background = 'transparent';
        cardEl.style.background = 'transparent';
      }
      inst.needsRender = true;
    });

    const doPaste3DToCanvas = (e) => {
      if (e) e.stopPropagation();
      inst.renderer.render(inst.scene, inst.camera);
      const dataUrl = inst.renderer.domElement.toDataURL('image/png');
      const { fabric } = window;
      if (!fabric) return;
      fabric.Image.fromURL(dataUrl, (imgObj) => {
        if (!imgObj) return;
        const pBr = proxyObj.getBoundingRect(true, true);
        imgObj.set({
          left: Math.round(pBr.left + pBr.width + 28),
          top: Math.round(pBr.top),
          scaleX: (pBr.width / Math.max(1, imgObj.width)) * 0.95,
          scaleY: (pBr.width / Math.max(1, imgObj.width)) * 0.95
        });
        imgObj.__omniAllowSelect = true;
        stampOmniMetadata(imgObj, {
          omniId: generateOmniId('3d-snapshot'),
          omniType: 'local-image',
          autoContrast: false
        });
        applyObjectInteractionState(imgObj);
        this.canvas.add(imgObj);
        this.canvas.setActiveObject(imgObj);
        this.canvas.requestRenderAll();
        historyManager.saveState('model3d:stamped');
        this.boardManager.scheduleThumbnailUpdate();
        if (this.onToast) {
          this.onToast('Pasted 3D Model snapshot to Canvas!');
        }
      });
    };

    cardEl.querySelector('[data-3d-act="stamp"]')?.addEventListener('click', doPaste3DToCanvas);
    cardEl.querySelector('[data-vec-act="paste-to-canvas"]')?.addEventListener('click', doPaste3DToCanvas);

    cardEl.querySelector('[data-3d-act="delete"]')?.addEventListener('click', () => {
      this.destroyInstance(inst.omniId, true);
    });

    cardEl.querySelectorAll('[data-3d-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.snapCameraToPreset(inst, btn.getAttribute('data-3d-cam'));
      });
    });
  }

  destroyInstance(omniId, removeFromCanvas = false) {
    const inst = this.instances.get(omniId);
    if (!inst) return;
    if (inst.rafId) cancelAnimationFrame(inst.rafId);
    if (inst.ensureOrbitReleased) {
      window.removeEventListener('pointermove', inst.ensureOrbitReleased);
    }
    try {
      inst.controls?.dispose();
      inst.renderer?.dispose();
    } catch (_) {}
    inst.cardEl?.remove();
    this.instances.delete(omniId);

    if (removeFromCanvas && inst.proxyObj && this.canvas.getObjects().includes(inst.proxyObj)) {
      this.canvas.remove(inst.proxyObj);
      this.canvas.requestRenderAll();
      historyManager.saveState('model3d:deleted');
      this.boardManager.scheduleThumbnailUpdate();
    }

    const remaining3D = document.querySelectorAll('.omni-live-atom-card, .omni-3d-card').length;
    document.body.classList.toggle('omni-has-live-3d', remaining3D > 0);
    const container = this.boardManager?.boardCanvasEl?.closest('.canvas-container');
    if (container) {
      container.style.backgroundColor = 'transparent';
      container.style.background = 'transparent';
    }
    this.boardManager?.gridRenderer?.render?.();
  }

  destroyAllInstances() {
    if (this.instances) {
      this.instances.forEach((inst) => {
        if (inst.rafId) cancelAnimationFrame(inst.rafId);
        if (inst.ensureOrbitReleased) {
          window.removeEventListener('pointermove', inst.ensureOrbitReleased);
        }
        try {
          inst.controls?.dispose();
          inst.renderer?.dispose();
        } catch (_) {}
        inst.cardEl?.remove();
      });
      this.instances.clear();
    }
    document.querySelectorAll('.omni-3d-card').forEach((el) => el.remove());
    const remaining3D = document.querySelectorAll('.omni-live-atom-card').length;
    document.body.classList.toggle('omni-has-live-3d', remaining3D > 0);
    const container = this.boardManager?.boardCanvasEl?.closest('.canvas-container');
    if (container) {
      container.style.backgroundColor = 'transparent';
      container.style.background = 'transparent';
    }
    this.boardManager?.gridRenderer?.render?.();
  }

  syncSingleInstanceTransform(inst) {
    const { proxyObj, cardEl, renderer, camera } = inst;
    if (!proxyObj || !this.canvas.getObjects().includes(proxyObj)) {
      this.destroyInstance(inst.omniId, false);
      return;
    }

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();

    proxyObj.setCoords();
    const worldBr = proxyObj.getBoundingRect(true, true);

    const screenLeft = rect.left + (worldBr.left * zoom + vpt[4]);
    const screenTop = rect.top + (worldBr.top * zoom + vpt[5]);
    const screenW = Math.max(260, Math.round(worldBr.width * zoom));
    const screenH = Math.max(200, Math.round(worldBr.height * zoom));

    cardEl.style.left = `${Math.round(screenLeft)}px`;
    cardEl.style.top = `${Math.round(screenTop)}px`;
    cardEl.style.width = `${screenW}px`;
    cardEl.style.height = `${screenH}px`;

    const vpW = screenW;
    const vpH = Math.max(140, screenH - 34);
    if (inst.lastW !== vpW || inst.lastH !== vpH) {
      inst.lastW = vpW;
      inst.lastH = vpH;
      renderer.setSize(vpW, vpH, false);
      camera.aspect = vpW / vpH;
      camera.updateProjectionMatrix();
      inst.needsRender = true;
    }
  }

  broadcast3DInstanceState(inst, kind = 'full', includeBinary = false) {
    if (this.isApplyingRemote3D || !inst) return;
    const payload = {
      omniId: inst.omniId,
      kind,
      camera: {
        px: Number(inst.camera.position.x.toFixed(4)),
        py: Number(inst.camera.position.y.toFixed(4)),
        pz: Number(inst.camera.position.z.toFixed(4)),
        tx: Number(inst.controls.target.x.toFixed(4)),
        ty: Number(inst.controls.target.y.toFixed(4)),
        tz: Number(inst.controls.target.z.toFixed(4))
      },
      wireframe: inst.wireframe,
      bgMode: inst.bgMode,
      spatialVis: {
        grid: inst.spatialRef?.gridGroup?.visible ?? true,
        axes: inst.spatialRef?.axesGroup?.visible ?? true,
        ticks: inst.spatialRef?.ticksGroup?.visible ?? true,
        xy: inst.spatialRef?.planes?.xy?.visible ?? false,
        xz: inst.spatialRef?.planes?.xz?.visible ?? false,
        yz: inst.spatialRef?.planes?.yz?.visible ?? false
      },
      shapeState: JSON.parse(JSON.stringify(inst.shapeState || {})),
      vectorState: inst.vectorState
        ? {
            vecA: inst.vectorState.vecA,
            vecB: inst.vectorState.vecB,
            showA: inst.vectorState.showA,
            showB: inst.vectorState.showB,
            showSum: inst.vectorState.showSum,
            showCross: inst.vectorState.showCross,
            angleTarget: inst.vectorState.angleTarget,
            showAxisAngles: inst.vectorState.showAxisAngles,
            showPlaneAngles: inst.vectorState.showPlaneAngles,
            projPlane: inst.vectorState.projPlane
          }
        : null,
      clipState: inst.clipState
        ? {
            enabled: inst.clipState.enabled,
            axis: inst.clipState.axis,
            offset: inst.clipState.offset,
            flipped: inst.clipState.flipped
          }
        : null
    };

    // Persist lightweight state onto the Fabric proxy object so full-board syncs include it automatically!
    if (inst.proxyObj) {
      inst.proxyObj.set('model3DMeta', {
        ...(inst.proxyObj.model3DMeta || {}),
        liveState: payload
      });
    }

    window.dispatchEvent(
      new CustomEvent('omni:3d-state-changed', {
        detail: {
          ...payload,
          ext: inst.sourceData?.ext || null,
          fileName: inst.sourceData?.fileName || null,
          arrayBuffer: includeBinary ? inst.sourceData?.arrayBuffer || null : null
        }
      })
    );
  }

  async applyRemote3DState(msg) {
    if (!msg || !msg.omniId) return;
    let inst = this.instances.get(msg.omniId);

    // If the 3D stage isn't mounted yet on the Student's screen, find its proxy object and mount it now!
    if (!inst) {
      const proxyObj = this.canvas
        .getObjects()
        .find((o) => o.omniId === msg.omniId && o.omniType === 'model-3d');
      if (proxyObj) {
        await this.mountWebGLStageForProxy(proxyObj, {
          fileName: msg.fileName || proxyObj.model3DMeta?.title || '3D Studio',
          ext: msg.ext || null,
          arrayBuffer: msg.arrayBuffer || null,
          emptySpaceOnly: !msg.arrayBuffer
        });
        inst = this.instances.get(msg.omniId);
      }
    }
    if (!inst) return;

    this.isApplyingRemote3D = true;
    try {
      if (msg.arrayBuffer && msg.ext && !inst.sourceData?.arrayBuffer) {
        inst.sourceData = {
          fileName: msg.fileName || '3D Model',
          ext: msg.ext,
          arrayBuffer: msg.arrayBuffer
        };
        inst.shapeState.isProcedural = false;
        if (inst.modelRoot) inst.scene.remove(inst.modelRoot);
        await this.parseAndCenterMesh(inst, inst.sourceData);
      }

      if (msg.camera) {
        inst.camera.position.set(msg.camera.px, msg.camera.py, msg.camera.pz);
        inst.controls.target.set(msg.camera.tx, msg.camera.ty, msg.camera.tz);
        inst.controls.update();
      }

      if (msg.spatialVis && inst.spatialRef) {
        inst.spatialRef.gridGroup.visible = Boolean(msg.spatialVis.grid);
        inst.spatialRef.axesGroup.visible = Boolean(msg.spatialVis.axes);
        inst.spatialRef.ticksGroup.visible = Boolean(msg.spatialVis.ticks);
        if (inst.spatialRef.planes) {
          inst.spatialRef.planes.xy.visible = Boolean(msg.spatialVis.xy);
          inst.spatialRef.planes.xz.visible = Boolean(msg.spatialVis.xz);
          inst.spatialRef.planes.yz.visible = Boolean(msg.spatialVis.yz);
        }
      }

      if (msg.kind !== 'camera') {
        if (typeof msg.wireframe === 'boolean') {
          inst.wireframe = msg.wireframe;
        }
        if (msg.shapeState && inst.shapeState.isProcedural) {
          Object.assign(inst.shapeState, msg.shapeState);
          this.rebuildProceduralShapeOrSurface(inst);
        }
        if (msg.vectorState && inst.vectorState) {
          Object.assign(inst.vectorState, msg.vectorState);
          this.rebuildVectorAnalysisScene(inst);
        }
        if (msg.clipState && inst.clipState) {
          Object.assign(inst.clipState, msg.clipState);
          this.applyCrossSectionClipping(inst);
        }
      }

      inst.needsRender = true;
    } finally {
      this.isApplyingRemote3D = false;
    }
  }

  syncAllInstances() {
    this.instances.forEach((inst) => this.syncSingleInstanceTransform(inst));
  }

  bindCanvasSyncEvents() {
    this.canvas.on('after:render', () => {
      this.syncAllInstances();
    });

    // Auto-mount WebGL 3D Viewer whenever a `model-3d` proxy object is added via P2P Sync or Undo/Redo!
    this.canvas.on('object:added', async (opt) => {
      const obj = opt.target;
      if (obj && obj.omniType === 'model-3d' && obj.omniId && !this.instances.has(obj.omniId)) {
        const meta = obj.model3DMeta || {};
        await this.mountWebGLStageForProxy(obj, {
          fileName: meta.title || '3D Vector & Shape Studio',
          emptySpaceOnly: true
        });
        if (meta.liveState) {
          await this.applyRemote3DState(meta.liveState);
        }
      }
    });

    // Hook into rebuild methods so knob/vector/slice changes broadcast immediately to connected peers
    const origRebuildShape = this.rebuildProceduralShapeOrSurface.bind(this);
    this.rebuildProceduralShapeOrSurface = (inst) => {
      origRebuildShape(inst);
      if (!this.isApplyingRemote3D) this.broadcast3DInstanceState(inst, 'shape');
    };

    const origRebuildVec = this.rebuildVectorAnalysisScene.bind(this);
    this.rebuildVectorAnalysisScene = (inst) => {
      origRebuildVec(inst);
      if (!this.isApplyingRemote3D) this.broadcast3DInstanceState(inst, 'vector');
    };

    const origApplyClip = this.applyCrossSectionClipping.bind(this);
    this.applyCrossSectionClipping = (inst) => {
      origApplyClip(inst);
      if (!this.isApplyingRemote3D) this.broadcast3DInstanceState(inst, 'clip');
    };

    this.canvas.on('object:removed', (opt) => {
      const obj = opt.target;
      if (obj && obj.omniId && this.instances.has(obj.omniId)) {
        this.destroyInstance(obj.omniId, false);
      }
    });

    store.on('page:switching', () => this.destroyAllInstances());
    store.on('page:switched', () => {
      const objs = this.canvas.getObjects();
      objs.forEach((obj) => {
        if (obj && (obj.omniType === 'model-3d' || obj.omniType === '3d-model') && obj.model3DMeta) {
          this.mountStageForProxy(obj);
        }
      });
    });

    this.workspaceEl.addEventListener('drop', async (e) => {
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;

      for (const file of files) {
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        if (ext === 'glb' || ext === 'gltf' || ext === 'obj' || ext === 'stl') {
          e.preventDefault();
          dismissAnyStuckDropOverlays();
          const worldPt = this.boardManager.inkEngine.clientToWorld(e.clientX, e.clientY);
          await this.import3DFileOntoBoard(file, { x: worldPt.x - 460, y: worldPt.y - 320 });
        }
      }
    });
  }
}

export function initModel3DViewer(omniApp) {
  return new Model3DViewerFeature(omniApp);
}

export default initModel3DViewer;