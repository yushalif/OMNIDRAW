/**
 * OmniBoard PWA — Interactive 3D Model Viewer & Blender-Style 3D Spatial Vector Lab
 * (`js/features/model-3d-viewer.js`)
 *
 * Implements:
 *  - Task 31: Blender-style multi-subdivision 3D floor grid, Red/Green/Blue X/Y/Z principal axes,
 *    coordinate tick labels, translucent XY/XZ/YZ plane toggles, and top-right orientation gizmo.
 *  - Task 32: Interactive 3D Cross-Section Clipping Plane Slider (Slice X / Y / Z, Flip Normal,
 *    live range slider, double-sided interior shading, and neon section-plane helper ring).
 *  - Task 33: 3D Vector Equation Plotter (parses `3i + 2j + 4k` or component inputs), Resultant
 *    (A + B) with parallelogram law guides, Cross Product (A × B) with shaded area parallelogram,
 *    inter-vector angle arc θ, and live Dot / Cross / Magnitude telemetry.
 *  - Task 34: Direction Cosine Angles (α, β, γ arcs to +X, +Y, +Z axes + 3D component box) and
 *    Coordinate Plane Projection Angles (φ_XY, φ_XZ, φ_YZ shadow vector + right-angle drop triangle).
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

const THREE_CDN_BASE = 'https://cdn.jsdelivr.net/npm/three@0.128.0';
const THREE_SCRIPTS = [
  `${THREE_CDN_BASE}/build/three.min.js`,
  `${THREE_CDN_BASE}/examples/js/controls/OrbitControls.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/DRACOLoader.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/GLTFLoader.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/OBJLoader.js`,
  `${THREE_CDN_BASE}/examples/js/loaders/STLLoader.js`
];

const CUBE_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`;
const AXES_3D_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9l7.5 4.5"/><path d="M12 12 4.5 16.5"/><polyline points="9 6 12 3 15 6"/><polyline points="18.5 13 19.5 16.5 16 17.5"/><polyline points="8 17.5 4.5 16.5 5.5 13"/></svg>`;

function ensure3DPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('model3DMeta')) {
    CUSTOM_FABRIC_PROPS.push('model3DMeta');
  }
}

function loadScriptSequential(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve(true);
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve(true);
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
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
 * Parses a vector equation string such as "3i - 2j + 4.5k", "i + j - k", or "3, -2, 4"
 * into numeric { x, y, z } components.
 */
export function parseVectorEquationString(rawStr, fallback = { x: 0, y: 0, z: 0 }) {
  if (!rawStr || typeof rawStr !== 'string') return { ...fallback };
  const s = rawStr
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .replace(/\\hat\{?([ijk])\}?/gi, '$1')
    .replace(/[<>()[\]]/g, '');

  // Support comma-separated tuple: "3, 2, 4"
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
    if (rawCoeff === '-' || rawCoeff === '+') {
      val = rawCoeff === '-' ? -1 : 1;
    } else if (rawCoeff !== '') {
      val = parseFloat(rawCoeff);
    }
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

/**
 * Creates a crisp 2D canvas Sprite for 3D axis, vector & angle labels so text always faces the camera.
 */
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
 * Builds a high-visibility 3D Vector Arrow Mesh (Cylindrical Shaft + Conical Head + Tip Label)
 */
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

  // Shaft cylinder along +Y, then oriented to `dir`
  const shaftGeom = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 16);
  shaftGeom.translate(0, shaftLen / 2, 0);
  const shaftMesh = new THREE.Mesh(shaftGeom, mat);

  // Cone head at tip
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

/**
 * Builds a 3D Circular Arc + Shaded Sector + Degree Label between two 3D direction vectors `dirA` and `dirB`.
 */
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

  // Arc curve line
  const arcGeom = new THREE.BufferGeometry().setFromPoints(arcPts);
  const arcMat = new THREE.LineBasicMaterial({
    color: colorHex,
    linewidth: 2,
    transparent: true,
    opacity: 0.95
  });
  group.add(new THREE.Line(arcGeom, arcMat));

  // Subtle shaded fan sector
  const fanPositions = [];
  for (let i = 0; i < segments; i += 1) {
    fanPositions.push(
      0,
      0,
      0,
      arcPts[i].x,
      arcPts[i].y,
      arcPts[i].z,
      arcPts[i + 1].x,
      arcPts[i + 1].y,
      arcPts[i + 1].z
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

  // Mid-arc label sprite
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
      max-width: 200px;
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

    /* Task 32: Cross-Section Clipping Plane Slider Bar */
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

    /* Task 33 & 34: 3D Vector Lab & Angles Drawer */
    .omni-3d-vector-drawer {
      position: absolute;
      top: 42px;
      left: 10px;
      width: min(355px, calc(100% - 20px));
      max-height: calc(100% - 86px);
      overflow-y: auto;
      background: rgba(11, 17, 30, 0.94);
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

    .omni-3d-vector-drawer.hidden {
      display: none !important;
    }

    .omni-vec-row {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .omni-vec-badge {
      font-family: var(--font-mono);
      font-weight: 800;
      font-size: 11px;
      padding: 2px 6px;
      border-radius: 4px;
      min-width: 26px;
      text-align: center;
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
        this.onToast('🧊 Loading Three.js 3D WebGL Engine...');
      }
      for (const url of THREE_SCRIPTS) {
        await loadScriptSequential(url);
      }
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
            <span>3D Vector Space (XYZ)</span>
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
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const cx =
      worldPos && typeof worldPos.x === 'number'
        ? Math.round(worldPos.x)
        : Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom - width / 2);
    const cy =
      worldPos && typeof worldPos.y === 'number'
        ? Math.round(worldPos.y)
        : Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom - height / 2);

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

    const label = new fabric.Text(`🧊 3D Viewport: ${title}\n(Drag in Move Mode to reposition)`, {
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

    group.set('model3DMeta', {
      title,
      width,
      height
    });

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
    const proxyObj = this.createProxyGroupOnBoard('3D Vector Lab (XYZ)', 920, 640, dropWorldPos);
    await this.mountWebGLStageForProxy(proxyObj, {
      fileName: '3D Vector Lab (XYZ)',
      emptySpaceOnly: true,
      autoOpenVectorDrawer: true
    });
    if (this.onToast) {
      this.onToast('🧊 Spawned 3D Vector Lab — Plot i,j,k vectors, Cross Product & Axis/Plane Angles!');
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
        this.onToast(`🧊 Loaded 3D Model: ${file.name} — Use "✂️ Slice" to cross-section or "↗ Vectors" to plot!`);
      }
    } catch (err) {
      if (this.onToast) {
        this.onToast(`⚠️ 3D Model Import Error: ${err.message}`);
      }
    }
  }

  /**
   * Task 31: Builds the Blender-Style Spatial Reference Environment
   */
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
   * Task 32: Builds the Visual Cross-Section Clipping Ring Helper & Updates Mesh Clipping Planes
   */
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
      axis: 'x', // 'x' | 'y' | 'z'
      offset: 0.5, // -6.0 to +6.0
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
    // Plane equation: normal · P + constant = 0 => at P = axis * offset, constant = -sign * offset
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

  /**
   * Tasks 33 & 34: Rebuilds All Plotted 3D Vectors, Cross Product Area Parallelogram,
   * Direction Cosine Angle Arcs (α, β, γ), and Plane Projection Shadows (φ_XY, φ_XZ, φ_YZ).
   */
  rebuildVectorAnalysisScene(inst) {
    const { THREE } = window;
    const vs = inst.vectorState;
    if (!vs) return;

    if (!vs.rootGroup) {
      vs.rootGroup = new THREE.Group();
      inst.scene.add(vs.rootGroup);
    }

    // Clear previous vector meshes & sprites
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
    const cosTheta = magA > 1e-5 && magB > 1e-5 ? Math.max(-1, Math.min(1, dotAB / (magA * magB))) : 1;
    const thetaDeg = (Math.acos(cosTheta) * 180) / Math.PI;

    // 1. Plot Vector A (Amber #f59e0b)
    if (vs.showA && magA > 0.001) {
      vs.rootGroup.add(
        create3DVectorArrowGroup(
          vA,
          0xf59e0b,
          '#fbbf24',
          `A (${vA.x}, ${vA.y}, ${vA.z})`
        )
      );
    }

    // 2. Plot Vector B (Cyan #06b6d4)
    if (vs.showB && magB > 0.001) {
      vs.rootGroup.add(
        create3DVectorArrowGroup(
          vB,
          0x06b6d4,
          '#22d3ee',
          `B (${vB.x}, ${vB.y}, ${vB.z})`
        )
      );
    }

    // 3. Plot Resultant R = A + B (Emerald #10b981) + Parallelogram Law Dashed Guides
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
      const g1 = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([vA, vSum]),
        guideMat
      );
      g1.computeLineDistances();
      const g2 = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([vB, vSum]),
        guideMat
      );
      g2.computeLineDistances();
      vs.rootGroup.add(g1, g2);
    }

    // 4. Plot Cross Product C = A × B (Purple #a855f7) + Shaded Area Parallelogram + Angle θ_AB
    if (vs.showCross) {
      if (magA > 0.001 && magB > 0.001) {
        const arcR = Math.min(2.2, Math.max(0.8, Math.min(magA, magB) * 0.42));
        const { group: abArc } = create3DAngleArcGroup(
          vA,
          vB,
          arcR,
          0xc084fc,
          '#e9d5ff',
          'θ='
        );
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

        // Shaded Parallelogram spanned by A and B (Area = |A × B|)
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

    // Select Target Vector for Task 34 (Direction Cosines α,β,γ & Plane Projections φ)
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

      // Task 34A: Direction Cosine Angle Arcs (α to +X, β to +Y, γ to +Z) + 3D Component Box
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

        // Dashed 3D rectangular prism showing (vx, vy, vz) coordinate projections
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

      // Task 34B: Coordinate Plane Projection Shadow Vector & Elevation Angle φ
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
          // Shadow projection arrow on the plane
          vs.rootGroup.add(
            create3DVectorArrowGroup(
              projVec,
              0x38bdf8,
              '#7dd3fc',
              `Proj_${planeLabel}`
            )
          );

          // Dashed perpendicular drop line from vector tip to the projection tip on the plane
          const dropLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([tv, projVec]),
            new THREE.LineDashedMaterial({
              color: 0xfacc15,
              dashSize: 0.22,
              gapSize: 0.14
            })
          );
          dropLine.computeLineDistances();
          vs.rootGroup.add(dropLine);

          // Shaded right-triangle between Origin, Vector Tip, and Plane Shadow Tip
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

          // Elevation angle arc φ between the vector and its shadow projection on the plane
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

    // Update live mathematical readout in the Vector Lab drawer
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
            🔄 3D Orbit
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="slice-drawer" title="Task 32: Interactive 3D Cross-Section Clipping Plane Slider">
            ✂️ Slice
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="vector-drawer" title="Tasks 33 &amp; 34: 3D Vector Plotter, Cross Product &amp; Axis/Plane Angles">
            ↗ Vectors
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="wireframe" title="Toggle Wireframe Overlay">
            🕸 Wire
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="autorotate" title="Toggle Auto-Turntable Rotation">
            ⟳ Spin
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="bg-toggle" title="Cycle 3D Stage Background (Blender Dark / Studio Light / Transparent)">
            ◑ BG
          </button>
          <button type="button" class="omni-3d-btn" data-3d-act="stamp" title="Stamp Current 3D Angle onto Board as an Image so you can draw &amp; write over it!">
            📸 Stamp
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
          <button type="button" class="omni-3d-btn" data-clip-toggle title="Enable / Disable Live Mesh Cross-Section Slicing">✂️ Slice: OFF</button>
          <button type="button" class="omni-3d-btn active" data-clip-axis="x" title="Slice along X-Axis">X</button>
          <button type="button" class="omni-3d-btn" data-clip-axis="y" title="Slice along Y-Axis">Y</button>
          <button type="button" class="omni-3d-btn" data-clip-axis="z" title="Slice along Z-Axis">Z</button>
          <button type="button" class="omni-3d-btn" data-clip-flip title="Flip Clipping Direction">⇄ Flip</button>
          <input type="range" class="omni-3d-clip-slider" data-clip-slider min="-5" max="5" step="0.05" value="0.5" title="Sweep Cross-Section Cut Plane" />
          <span data-clip-val style="font-family:var(--font-mono);min-width:36px;text-align:right;">+0.50</span>
        </div>

        <!-- Tasks 33 & 34: 3D Vector Equation Plotter, Cross Product & Direction Cosine / Plane Angles Drawer -->
        <div class="omni-3d-vector-drawer hidden" data-vector-drawer>
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(148,163,184,0.2);padding-bottom:4px;">
            <span style="font-weight:800;color:#38bdf8;">↗ 3D Vector &amp; Angle Lab</span>
            <span style="font-size:9.5px;color:#94a3b8;">Type <code>3i+2j+4k</code> or x,y,z</span>
          </div>

          <!-- Vector A Row -->
          <div class="omni-vec-row">
            <button type="button" class="omni-3d-btn active" data-vec-toggle="A" style="border-color:#f59e0b;color:#fbbf24;" title="Show/Hide Vector A">A⃗</button>
            <input type="text" class="omni-vec-eq-input" data-vec-eq="A" value="3i + 4j + 2k" placeholder="e.g. 3i + 4j + 2k" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="A:x" value="3" title="Ax" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="A:y" value="4" title="Ay" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="A:z" value="2" title="Az" />
          </div>

          <!-- Vector B Row -->
          <div class="omni-vec-row">
            <button type="button" class="omni-3d-btn active" data-vec-toggle="B" style="border-color:#06b6d4;color:#22d3ee;" title="Show/Hide Vector B">B⃗</button>
            <input type="text" class="omni-vec-eq-input" data-vec-eq="B" value="-2i + 3j + 4k" placeholder="e.g. -2i + 3j + 4k" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="B:x" value="-2" title="Bx" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="B:y" value="3" title="By" />
            <input type="number" step="0.5" class="omni-vec-num-input" data-vec-comp="B:z" value="4" title="Bz" />
          </div>

          <!-- Resultant (A+B) & Cross Product (A×B) Toggles -->
          <div class="omni-vec-row" style="justify-content:space-between;">
            <button type="button" class="omni-3d-btn" data-vec-toggle="sum" style="flex:1;" title="Plot Resultant Vector R = A + B with Parallelogram Guides">
              ➕ A⃗ + B⃗ (Sum)
            </button>
            <button type="button" class="omni-3d-btn active" data-vec-toggle="cross" style="flex:1;" title="Plot Cross Product A × B &amp; Shaded Area Parallelogram">
              ✖️ A⃗ × B⃗ (Cross)
            </button>
          </div>

          <!-- Task 34: Direction Cosine Angles (α, β, γ) & Plane Projection Angles (φ) -->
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
            <button type="button" class="omni-3d-btn" data-vec-toggle="axisAngles" title="Task 34: Show Direction Cosine Angles α (with +X), β (with +Y), γ (with +Z) &amp; 3D Component Box">
              ∠ α, β, γ Axes
            </button>
            <button type="button" class="omni-3d-btn" data-vec-toggle="planeAngles" title="Task 34: Show Orthogonal Projection Shadow &amp; Elevation Angle φ with Plane">
              📐 Plane Proj
            </button>
            <div style="display:inline-flex;gap:2px;">
              <button type="button" class="omni-3d-btn active" data-proj-plane="xz" title="Project onto XZ Plane">XZ</button>
              <button type="button" class="omni-3d-btn" data-proj-plane="xy" title="Project onto XY Plane">XY</button>
              <button type="button" class="omni-3d-btn" data-proj-plane="yz" title="Project onto YZ Plane">YZ</button>
            </div>
          </div>

          <!-- Live Vector Math Telemetry Readout -->
          <div class="omni-vec-readout" data-vec-readout></div>
        </div>

        <!-- Task 31: Interactive Blender-Style Top-Right Orientation Gizmo -->
        <canvas class="omni-3d-gizmo-canvas" width="86" height="86" title="Click X, Y, or Z orb to snap camera view"></canvas>

        <span class="omni-3d-stats" data-3d-stats>3D Stage Ready</span>

        <div class="omni-3d-axis-bar">
          <button type="button" class="omni-3d-btn" data-3d-cam="front" title="Front View (+Z)">Front</button>
          <button type="button" class="omni-3d-btn" data-3d-cam="side" title="Right Side View (+X)">Side</button>
          <button type="button" class="omni-3d-btn" data-3d-cam="top" title="Top View (+Y)">Top</button>
          <button type="button" class="omni-3d-btn" data-3d-cam="iso" title="Reset Isometric View">Iso</button>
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

    // Prevent typing or dragging sliders inside the Slice Bar or Vector Drawer from rotating the 3D camera
    const clipBarEl = cardEl.querySelector('[data-clip-bar]');
    const vectorDrawerEl = cardEl.querySelector('[data-vector-drawer]');
    [clipBarEl, vectorDrawerEl].forEach((panel) => {
      if (!panel) return;
      ['pointerdown', 'mousedown', 'click', 'dblclick', 'keydown', 'keyup', 'wheel'].forEach(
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
      vectorState: {
        active: Boolean(sourceData.autoOpenVectorDrawer),
        vecA: { x: 3, y: 4, z: 2 },
        vecB: { x: -2, y: 3, z: 4 },
        showA: true,
        showB: true,
        showSum: false,
        showCross: true,
        angleTarget: 'A', // 'A' | 'B' | 'sum' | 'cross'
        showAxisAngles: Boolean(sourceData.autoOpenVectorDrawer),
        showPlaneAngles: false,
        projPlane: 'xz', // 'xz' | 'xy' | 'yz'
        rootGroup: null
      }
    };

    this.instances.set(omniId, inst);
    this.initCrossSectionState(inst);

    const request3DRender = () => {
      inst.needsRender = true;
    };
    controls.addEventListener('change', request3DRender);

    if (!sourceData.emptySpaceOnly) {
      await this.parseAndCenterMesh(inst, sourceData);
    } else if (statsEl) {
      statsEl.textContent = '3D Vector Space [-10, +10] • Red=X, Green=Y, Blue=Z';
    }

    if (sourceData.autoOpenVectorDrawer) {
      vectorDrawerEl?.classList.remove('hidden');
      cardEl.querySelector('[data-3d-act="vector-drawer"]')?.classList.add('active');
      cardEl.querySelector('[data-vec-toggle="axisAngles"]')?.classList.add('active');
      this.rebuildVectorAnalysisScene(inst);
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
      const geom = new THREE.TorusKnotGeometry(1.4, 0.42, 128, 32);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.25,
        metalness: 0.3,
        side: THREE.DoubleSide
      });
      loadedObject = new THREE.Mesh(geom, mat);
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

    // Task 31: Clickable Top-Right Blender Orientation Gizmo Orbs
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

    // Task 32: Cross-Section Clipping Bar Controls
    const sliceDrawerBtn = cardEl.querySelector('[data-3d-act="slice-drawer"]');
    sliceDrawerBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willShow = clipBarEl.classList.contains('hidden');
      clipBarEl.classList.toggle('hidden', !willShow);
      sliceDrawerBtn.classList.toggle('active', willShow);
      if (willShow) {
        vectorDrawerEl?.classList.add('hidden');
        cardEl.querySelector('[data-3d-act="vector-drawer"]')?.classList.remove('active');
        if (!inst.clipState.enabled) {
          inst.clipState.enabled = true;
          const toggleBtn = cardEl.querySelector('[data-clip-toggle]');
          if (toggleBtn) {
            toggleBtn.classList.add('active');
            toggleBtn.textContent = '✂️ Slice: ON';
          }
          this.applyCrossSectionClipping(inst);
        }
      }
    });

    const clipToggleBtn = cardEl.querySelector('[data-clip-toggle]');
    clipToggleBtn?.addEventListener('click', () => {
      inst.clipState.enabled = !inst.clipState.enabled;
      clipToggleBtn.classList.toggle('active', inst.clipState.enabled);
      clipToggleBtn.textContent = inst.clipState.enabled ? '✂️ Slice: ON' : '✂️ Slice: OFF';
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
          clipToggleBtn.textContent = '✂️ Slice: ON';
        }
      }
      this.applyCrossSectionClipping(inst);
    });

    // Tasks 33 & 34: 3D Vector Lab & Angles Drawer Controls
    const vecDrawerBtn = cardEl.querySelector('[data-3d-act="vector-drawer"]');
    vecDrawerBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willShow = vectorDrawerEl.classList.contains('hidden');
      vectorDrawerEl.classList.toggle('hidden', !willShow);
      vecDrawerBtn.classList.toggle('active', willShow);
      if (willShow) {
        clipBarEl?.classList.add('hidden');
        sliceDrawerBtn?.classList.remove('active');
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
          // Automatically show the corresponding translucent reference plane when Plane Projection is turned on
          if (vs.showPlaneAngles && spatialRef.planes[vs.projPlane]) {
            spatialRef.planes[vs.projPlane].visible = true;
            cardEl
              .querySelector(`[data-3d-plane="${vs.projPlane}"]`)
              ?.classList.add('active');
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
        // Highlight the selected coordinate plane in the 3D scene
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
        btn.textContent = '🔄 3D Orbit';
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

    cardEl.querySelector('[data-3d-act="stamp"]')?.addEventListener('click', () => {
      inst.renderer.render(inst.scene, inst.camera);
      const dataUrl = inst.renderer.domElement.toDataURL('image/png');
      const { fabric } = window;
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
          this.onToast('📸 Stamped 3D View to Board — You can now draw or label directly over it!');
        }
      });
    });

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

  syncAllInstances() {
    this.instances.forEach((inst) => this.syncSingleInstanceTransform(inst));
  }

  bindCanvasSyncEvents() {
    this.canvas.on('after:render', () => {
      this.syncAllInstances();
    });

    this.canvas.on('object:removed', (opt) => {
      const obj = opt.target;
      if (obj && obj.omniId && this.instances.has(obj.omniId)) {
        this.destroyInstance(obj.omniId, false);
      }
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