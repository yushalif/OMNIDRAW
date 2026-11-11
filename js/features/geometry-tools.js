/**
 * OmniBoard PWA — Geometric Construction Toolkit: Ruler, Protractor & 3-Zone Compass
 * (`js/features/geometry-tools.js`)
 *
 * Instruments:
 *  1. Ruler: Straightedge with cm/mm ticks, dual-end rotation handles, and automatic Pen edge-snapping.
 *  2. Protractor: Semicircular 0°–180° dual-scale protractor with origin crosshair, rotation handle,
 *     and toggleable Pen angle-ray / rim-arc snapping.
 *  3. 2D Construction Compass:
 *     - Needle Point (Zone 1): Hover & drag to reposition the compass; automatically detects and snaps
 *       to intersections of lines, shapes, and previously drawn compass arcs!
 *     - Pencil / Lead Leg (Zone 2): Drag to extend or contract the compass radius R (without drawing).
 *     - Top Knurled Head (Zone 3): Drag to revolve the compass around the needle and draw a crisp
 *       vector ink arc directly onto the Fabric.js board!
 */

import { store, resolveAutoContrastColor, NEUTRAL_DARK_INK } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

const RULER_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/></svg>`;
const PROTRACTOR_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18a10 10 0 1 1 20 0Z"/><path d="M7 18a5 5 0 0 1 10 0"/><line x1="12" y1="18" x2="12" y2="14"/><line x1="12" y1="8" x2="12" y2="10"/><line x1="6.3" y1="10.3" x2="7.7" y2="11.7"/><line x1="17.7" y1="10.3" x2="16.3" y2="11.7"/></svg>`;
const COMPASS_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><line x1="12" y1="2" x2="12" y2="3"/><path d="m10.5 6.5-5.5 14"/><path d="m13.5 6.5 5.5 14"/><path d="M7 15h10"/></svg>`;

function ensureCompassArcPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('compassArcMeta')) {
    CUSTOM_FABRIC_PROPS.push('compassArcMeta');
  }
}

function normalizeAngleRad(a) {
  let res = a % (Math.PI * 2);
  if (res < 0) res += Math.PI * 2;
  return res;
}

function shortestAngleDelta(fromRad, toRad) {
  let diff = ((toRad - fromRad + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Exact 2D Line-Segment to Line-Segment intersection
 */
function intersectLineSegments(p1, p2, p3, p4) {
  const s1x = p2.x - p1.x;
  const s1y = p2.y - p1.y;
  const s2x = p4.x - p3.x;
  const s2y = p4.y - p3.y;
  const denom = -s2x * s1y + s1x * s2y;
  if (Math.abs(denom) < 1e-7) return null;

  const s = (-s1y * (p1.x - p3.x) + s1x * (p1.y - p3.y)) / denom;
  const t = (s2x * (p1.y - p3.y) - s2y * (p1.x - p3.x)) / denom;

  if (s >= -0.001 && s <= 1.001 && t >= -0.001 && t <= 1.001) {
    return {
      x: p1.x + t * s1x,
      y: p1.y + t * s1y
    };
  }
  return null;
}

/**
 * Exact Circle/Arc to Circle/Arc intersection for classical Euclid compass constructions!
 */
function intersectTwoCircles(c1, c2) {
  const dx = c2.cx - c1.cx;
  const dy = c2.cy - c1.cy;
  const d = Math.hypot(dx, dy);
  if (d > c1.r + c2.r || d < Math.abs(c1.r - c2.r) || d < 1e-6) return [];

  const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, c1.r * c1.r - a * a));
  const x2 = c1.cx + (a * dx) / d;
  const y2 = c1.cy + (a * dy) / d;

  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;

  return [
    { x: x2 + rx, y: y2 + ry },
    { x: x2 - rx, y: y2 - ry }
  ];
}

/**
 * Exact Line-Segment to Circle intersection
 */
function intersectSegmentWithCircle(p1, p2, circle) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const fx = p1.x - circle.cx;
  const fy = p1.y - circle.cy;

  const a = dx * dx + dy * dy;
  if (a < 1e-6) return [];
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - circle.r * circle.r;
  let disc = b * b - 4 * a * c;
  if (disc < 0) return [];

  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  const t2 = (-b + disc) / (2 * a);
  const out = [];
  if (t1 >= -0.01 && t1 <= 1.01) {
    out.push({ x: p1.x + t1 * dx, y: p1.y + t1 * dy });
  }
  if (Math.abs(t2 - t1) > 1e-5 && t2 >= -0.01 && t2 <= 1.01) {
    out.push({ x: p1.x + t2 * dx, y: p1.y + t2 * dy });
  }
  return out;
}

function injectGeometryToolsStyles() {
  if (document.getElementById('omniboard-geometry-tools-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-geometry-tools-styles';
  style.textContent = `
    .omni-geom-floating-bar {
      position: fixed;
      top: 58px;
      right: 18px;
      z-index: 620;
      background: var(--bg-panel);
      border: 1.5px solid var(--border-subtle);
      border-radius: 12px;
      padding: 6px 8px;
      display: flex;
      align-items: center;
      gap: 5px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(12px);
    }

    .omni-geom-floating-bar.hidden {
      display: none !important;
    }

    .omni-geom-pill {
      background: var(--bg-pill);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      height: 28px;
      padding: 0 9px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: all 0.12s ease;
    }

    .omni-geom-pill:hover {
      border-color: #38bdf8;
    }

    .omni-geom-pill.active {
      background: var(--accent-blue);
      border-color: var(--accent-blue);
      color: #ffffff;
    }
  `;
  document.head.appendChild(style);
}

export class GeometryToolsFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.inkEngine = omniApp.boardManager.inkEngine;
    this.overlayCanvasEl = omniApp.boardManager.overlayCanvasEl;
    this.onToast = omniApp.showStatusToast;

    // 1. Straightedge Ruler State (in World Coordinates)
    this.ruler = {
      visible: false,
      x: 560, // Center world X
      y: 380, // Center world Y
      length: 520, // World px (100px = 2cm)
      height: 62,
      angle: 0 // Radians
    };

    // 2. Semicircular Protractor State (in World Coordinates)
    this.protractor = {
      visible: false,
      x: 680, // Origin crosshair world X
      y: 440, // Origin crosshair world Y
      radius: 210,
      angle: 0, // Baseline rotation in radians
      snapToAngle: true, // Toggleable pen angle snap
      snapStepDeg: 5, // 1° | 5° | 15°
      activeRayAngleWorld: null
    };

    // 3. 2D Construction Compass State (in World Coordinates)
    this.compass = {
      visible: false,
      nx: 620, // Needle tip world X
      ny: 420, // Needle tip world Y
      radius: 180, // Distance from Needle to Pencil tip in world px
      angle: -Math.PI / 6, // Angle of Pencil tip relative to Needle in world radians
      hoverZone: null, // 'needle' | 'pencil' | 'head' | 'close' | null
      activeDragZone: null,
      snappedPoint: null, // { x, y, label } when needle or pencil snaps to an intersection!
      // Live arc drawing state when dragging the Top Knurled Head ('head')
      isDrawingArc: false,
      arcStartAngle: 0,
      arcSweepAngle: 0,
      lastPointerAngle: 0
    };

    this.activeInstrumentDrag = null;
    this.activePenConstraint = null;
    this.cachedIntersections = [];
    this.lastGeomBroadcastTime = 0;
    this.isApplyingRemoteGeom = false;
    this.app.geometryTools = this;

    ensureCompassArcPropsRegistered();
    injectGeometryToolsStyles();
    this.injectUIControls();
    this.patchInkEngineForRulerAndProtractorSnap();
    this.bindGeometryPointerAndRenderHooks();
  }

  injectUIControls() {
    // 1. Add Ruler, Protractor & Compass toggles into the "+ More" Dock Overflow Tray
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-geom-kit')) {
      const header = document.createElement('div');
      header.className = 'omni-more-tray-header';
      header.style.marginTop = '4px';
      header.textContent = 'Geometry Construction Kit';
      moreTray.appendChild(header);

      const items = [
        { id: 'ruler', label: 'Straightedge Ruler', icon: RULER_SVG, key: 'Ruler' },
        { id: 'protractor', label: 'Angle Protractor', icon: PROTRACTOR_SVG, key: 'Prot' },
        { id: 'compass', label: '2D Construction Compass', icon: COMPASS_SVG, key: 'Arc' }
      ];

      items.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'omni-more-tray-item';
        btn.dataset.geomToggle = it.id;
        btn.innerHTML = `
          <span class="omni-more-item-left">${it.icon}<span>${it.label}</span></span>
          <span class="omni-more-shortcut">${it.key}</span>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleInstrument(it.id);
          moreTray.classList.add('hidden');
        });
        moreTray.appendChild(btn);
      });
    }

    // 2. Also add a compact Floating Geometry Pill Bar when any instrument is active on screen
    const floatBar = document.createElement('div');
    floatBar.id = 'omni-geom-floating-bar';
    floatBar.className = 'omni-geom-floating-bar hidden';
    floatBar.innerHTML = `
      <button type="button" class="omni-geom-pill" data-bar-geom="ruler" title="Show/Hide Straightedge Ruler">${RULER_SVG}<span>Ruler</span></button>
      <button type="button" class="omni-geom-pill" data-bar-geom="protractor" title="Show/Hide Protractor">${PROTRACTOR_SVG}<span>Protractor</span></button>
      <button type="button" class="omni-geom-pill" data-bar-geom="compass" title="Show/Hide 2D Compass">${COMPASS_SVG}<span>Compass</span></button>
    `;
    document.body.appendChild(floatBar);
    this.floatBarEl = floatBar;

    floatBar.querySelectorAll('[data-bar-geom]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleInstrument(btn.getAttribute('data-bar-geom'));
      });
    });
  }

  centerWorldPos() {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    return {
      x: Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom),
      y: Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom)
    };
  }

  toggleInstrument(which) {
    const c = this.centerWorldPos();
    if (which === 'ruler') {
      this.ruler.visible = !this.ruler.visible;
      if (this.ruler.visible) {
        this.ruler.x = c.x;
        this.ruler.y = c.y + 60;
        if (this.onToast) {
          this.onToast('📏 Ruler Active — Draw near its top/bottom edge with the Pen tool to snap straight lines!');
        }
      }
    } else if (which === 'protractor') {
      this.protractor.visible = !this.protractor.visible;
      if (this.protractor.visible) {
        this.protractor.x = c.x;
        this.protractor.y = c.y + 40;
        if (this.onToast) {
          this.onToast('📐 Protractor Active — Toggle Angle Snap on its body, then draw with Pen to lock angles!');
        }
      }
    } else if (which === 'compass') {
      this.compass.visible = !this.compass.visible;
      if (this.compass.visible) {
        this.compass.nx = c.x - 80;
        this.compass.ny = c.y + 20;
        this.refreshBoardIntersectionsCache();
        if (this.onToast) {
          this.onToast(
            '🧭 Compass Active — Drag Needle to move (snaps to intersections!), drag Pencil to set radius, drag Top Head to draw arcs!'
          );
        }
      }
    }
    this.syncGeometryButtonsUI();
    this.emitGeometryLiveState(true);
    this.canvas.requestRenderAll();
  }

  syncGeometryButtonsUI() {
    const anyVisible =
      this.ruler.visible || this.protractor.visible || this.compass.visible;
    this.floatBarEl?.classList.toggle('hidden', !anyVisible);

    const map = {
      ruler: this.ruler.visible,
      protractor: this.protractor.visible,
      compass: this.compass.visible
    };
    Object.entries(map).forEach(([k, val]) => {
      document
        .querySelector(`[data-geom-toggle="${k}"]`)
        ?.classList.toggle('active', val);
      this.floatBarEl
        ?.querySelector(`[data-bar-geom="${k}"]`)
        ?.classList.toggle('active', val);
    });
  }

  /**
   * Computes all geometric line-segments, circles/arcs, and their exact intersections
   * across the board so the Compass Needle (and Pencil tip) can snap to them!
   */
  refreshBoardIntersectionsCache() {
    const segments = [];
    const circles = [];
    const snapPoints = [];

    const objects = this.canvas.getObjects();
    objects.forEach((obj) => {
      if (!obj || !obj.visible || obj.disappearingInk) return;

      // 1. Previously drawn Compass Arcs / Circles
      if (obj.compassArcMeta) {
        const m = obj.compassArcMeta;
        const dx = (obj.left || 0) - (m.initLeft ?? obj.left ?? 0);
        const dy = (obj.top || 0) - (m.initTop ?? obj.top ?? 0);
        const cx = m.cx + dx;
        const cy = m.cy + dy;
        circles.push({ cx, cy, r: m.r });
        snapPoints.push({ x: cx, y: cy, kind: 'center' });
        const startPt = {
          x: cx + Math.cos(m.startAngle) * m.r,
          y: cy + Math.sin(m.startAngle) * m.r,
          kind: 'endpoint'
        };
        const endPt = {
          x: cx + Math.cos(m.endAngle) * m.r,
          y: cy + Math.sin(m.endAngle) * m.r,
          kind: 'endpoint'
        };
        snapPoints.push(startPt, endPt);
        return;
      }

      // 2. Straight Lines & Arrows
      if (obj.shapeMeta && typeof obj.shapeMeta.x1 === 'number') {
        const m = obj.shapeMeta;
        if (
          m.shapeType === 'straight-line' ||
          m.shapeType === 'arrow' ||
          m.shapeType === 'double-arrow'
        ) {
          const p1 = { x: m.x1, y: m.y1 };
          const p2 = { x: m.x2, y: m.y2 };
          segments.push([p1, p2]);
          snapPoints.push(
            { x: p1.x, y: p1.y, kind: 'endpoint' },
            { x: p2.x, y: p2.y, kind: 'endpoint' },
            { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5, kind: 'midpoint' }
          );
          return;
        }
        if (m.shapeType === 'circle') {
          const r = Math.abs(m.x2 - m.x1) / 2;
          const cx = Math.min(m.x1, m.x2) + r;
          const cy = Math.min(m.y1, m.y2) + Math.abs(m.y2 - m.y1) / 2;
          circles.push({ cx, cy, r });
          snapPoints.push({ x: cx, y: cy, kind: 'center' });
          return;
        }
      }

      // 3. Polygons, Triangles, Rectangles & Straight Ink Segments
      const worldPts = this.inkEngine.getWorldCenterlineForStroke(obj);
      if (worldPts && worldPts.length >= 2 && worldPts.length <= 24) {
        for (let i = 0; i < worldPts.length - 1; i += 1) {
          const a = worldPts[i];
          const b = worldPts[i + 1];
          if (Math.hypot(b.x - a.x, b.y - a.y) > 8) {
            segments.push([a, b]);
            snapPoints.push({ x: a.x, y: a.y, kind: 'vertex' });
          }
        }
        const last = worldPts[worldPts.length - 1];
        snapPoints.push({ x: last.x, y: last.y, kind: 'vertex' });
      }
    });

    // Compute all Segment-Segment intersections
    for (let i = 0; i < segments.length; i += 1) {
      for (let j = i + 1; j < segments.length; j += 1) {
        const hit = intersectLineSegments(
          segments[i][0],
          segments[i][1],
          segments[j][0],
          segments[j][1]
        );
        if (hit) {
          snapPoints.push({ x: hit.x, y: hit.y, kind: 'intersection' });
        }
      }
    }

    // Compute all Circle-Circle intersections (essential for Euclid equilateral triangle / bisector constructions!)
    for (let i = 0; i < circles.length; i += 1) {
      for (let j = i + 1; j < circles.length; j += 1) {
        const pts = intersectTwoCircles(circles[i], circles[j]);
        pts.forEach((p) => snapPoints.push({ x: p.x, y: p.y, kind: 'intersection' }));
      }
    }

    // Compute all Segment-Circle intersections
    for (let i = 0; i < segments.length; i += 1) {
      for (let j = 0; j < circles.length; j += 1) {
        const pts = intersectSegmentWithCircle(segments[i][0], segments[i][1], circles[j]);
        pts.forEach((p) => snapPoints.push({ x: p.x, y: p.y, kind: 'intersection' }));
      }
    }

    this.cachedIntersections = snapPoints;
  }

  findClosestGeometricSnapPoint(worldX, worldY, maxScreenPx = 18) {
    const zoom = this.canvas.getZoom() || 1;
    const maxWorldDist = maxScreenPx / zoom;
    let best = null;

    for (let i = 0; i < this.cachedIntersections.length; i += 1) {
      const pt = this.cachedIntersections[i];
      const d = Math.hypot(worldX - pt.x, worldY - pt.y);
      // Prioritize true intersections slightly over midpoints
      const weight = pt.kind === 'intersection' ? d * 0.8 : d;
      if (d <= maxWorldDist && (!best || weight < best.weight)) {
        best = { x: pt.x, y: pt.y, kind: pt.kind, weight };
      }
    }
    return best;
  }

  /**
   * Patches `inkEngine.clientToWorld` so when the user draws with the Pen or Marker tool
   * near the Ruler's straightedge or the Protractor's origin/rim, the pen coordinates
   * smoothly snap to the instrument!
   */
  patchInkEngineForRulerAndProtractorSnap() {
    const origClientToWorld = this.inkEngine.clientToWorld.bind(this.inkEngine);
    this.rawClientToWorld = origClientToWorld;

    this.inkEngine.clientToWorld = (clientX, clientY) => {
      const rawPt = origClientToWorld(clientX, clientY);
      const state = store.getState();
      const isPenOrMarker =
        state.activeTool === 'pen' ||
        state.activeTool === 'highlighter' ||
        state.activeTool === 'laser';

      if (!isPenOrMarker || this.activeInstrumentDrag) {
        this.protractor.activeRayAngleWorld = null;
        return rawPt;
      }

      const zoom = this.canvas.getZoom() || 1;

      // If a stroke is already locked onto a Ruler edge or Protractor ray/rim, keep it locked for the whole stroke!
      if (this.inkEngine.isDrawing && this.activePenConstraint) {
        const c = this.activePenConstraint;
        if (c.type === 'ruler-edge') {
          const dx = rawPt.x - this.ruler.x;
          const dy = rawPt.y - this.ruler.y;
          const cos = Math.cos(-this.ruler.angle);
          const sin = Math.sin(-this.ruler.angle);
          const halfL = this.ruler.length / 2;
          const lx = Math.max(-halfL, Math.min(halfL, dx * cos - dy * sin));
          const ly = c.edgeSign * (this.ruler.height / 2 + 2 / zoom);
          const cosF = Math.cos(this.ruler.angle);
          const sinF = Math.sin(this.ruler.angle);
          return {
            x: this.ruler.x + lx * cosF - ly * sinF,
            y: this.ruler.y + lx * sinF + ly * cosF
          };
        }

        if (c.type === 'protractor-rim') {
          let ang = Math.atan2(rawPt.y - this.protractor.y, rawPt.x - this.protractor.x);
          if (this.protractor.snapToAngle) {
            const rel = ang - this.protractor.angle;
            const stepRad = (this.protractor.snapStepDeg * Math.PI) / 180;
            const snappedRel = Math.round(rel / stepRad) * stepRad;
            ang = this.protractor.angle + snappedRel;
          }
          this.protractor.activeRayAngleWorld = ang;
          const r = this.protractor.radius + 3 / zoom;
          return {
            x: this.protractor.x + Math.cos(ang) * r,
            y: this.protractor.y + Math.sin(ang) * r
          };
        }

        if (c.type === 'protractor-ray') {
          const ang = c.lockedAngleWorld;
          this.protractor.activeRayAngleWorld = ang;
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          const proj = Math.max(
            0,
            (rawPt.x - this.protractor.x) * ux + (rawPt.y - this.protractor.y) * uy
          );
          return {
            x: this.protractor.x + ux * proj,
            y: this.protractor.y + uy * proj
          };
        }
      }

      // Check initial proximity to Ruler top/bottom edges
      if (this.ruler.visible) {
        const dx = rawPt.x - this.ruler.x;
        const dy = rawPt.y - this.ruler.y;
        const cos = Math.cos(-this.ruler.angle);
        const sin = Math.sin(-this.ruler.angle);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const halfL = this.ruler.length / 2;
        const halfH = this.ruler.height / 2;
        const snapTol = 28 / zoom;

        if (Math.abs(lx) <= halfL + 16 / zoom) {
          const distTop = Math.abs(ly - -halfH);
          const distBot = Math.abs(ly - halfH);
          if (distTop <= snapTol || distBot <= snapTol) {
            const edgeSign = distTop <= distBot ? -1 : 1;
            if (this.inkEngine.isDrawing && !this.activePenConstraint) {
              this.activePenConstraint = { type: 'ruler-edge', edgeSign };
            }
            const clampedLx = Math.max(-halfL, Math.min(halfL, lx));
            const snappedLy = edgeSign * (halfH + 2 / zoom);
            const cosF = Math.cos(this.ruler.angle);
            const sinF = Math.sin(this.ruler.angle);
            return {
              x: this.ruler.x + clampedLx * cosF - snappedLy * sinF,
              y: this.ruler.y + clampedLx * sinF + snappedLy * cosF
            };
          }
        }
      }

      // Check proximity to Protractor (Origin Ray Snapping or Outer Rim Arc Snapping)
      if (this.protractor.visible && this.protractor.snapToAngle) {
        const dx = rawPt.x - this.protractor.x;
        const dy = rawPt.y - this.protractor.y;
        const dist = Math.hypot(dx, dy);
        const cos = Math.cos(-this.protractor.angle);
        const sin = Math.sin(-this.protractor.angle);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;

        // Upper semicircle check (ly <= 25)
        if (ly <= 25 / zoom && dist <= this.protractor.radius + 36 / zoom) {
          const stepRad = (this.protractor.snapStepDeg * Math.PI) / 180;
          const rawWorldAngle = Math.atan2(dy, dx);
          const relAngle = rawWorldAngle - this.protractor.angle;
          const snappedRel = Math.round(relAngle / stepRad) * stepRad;
          const snappedWorldAngle = this.protractor.angle + snappedRel;
          this.protractor.activeRayAngleWorld = snappedWorldAngle;

          // If pointer is near the outer curved rim, snap along the rim arc
          if (Math.abs(dist - this.protractor.radius) <= 22 / zoom && ly < -8 / zoom) {
            if (this.inkEngine.isDrawing && !this.activePenConstraint) {
              this.activePenConstraint = { type: 'protractor-rim' };
            }
            const r = this.protractor.radius + 3 / zoom;
            return {
              x: this.protractor.x + Math.cos(snappedWorldAngle) * r,
              y: this.protractor.y + Math.sin(snappedWorldAngle) * r
            };
          }

          // Otherwise snap along the radial angle ray from the Protractor Origin!
          if (this.inkEngine.isDrawing && !this.activePenConstraint) {
            this.activePenConstraint = {
              type: 'protractor-ray',
              lockedAngleWorld: snappedWorldAngle
            };
          }
          return {
            x: this.protractor.x + Math.cos(snappedWorldAngle) * dist,
            y: this.protractor.y + Math.sin(snappedWorldAngle) * dist
          };
        }
      }

      this.protractor.activeRayAngleWorld = null;
      return rawPt;
    };

    window.addEventListener('pointerup', () => {
      this.activePenConstraint = null;
      this.protractor.activeRayAngleWorld = null;
    });
  }

  /**
   * Computes the 3 key world positions of the 2D Compass:
   *  - Needle Tip: (nx, ny)
   *  - Pencil Tip: (px, py) at distance `radius` and angle `angle`
   *  - Top Knurled Head / Hinge: (hx, hy) forming an isosceles A-frame above the midpoint!
   */
  getCompassGeometryWorld() {
    const { nx, ny, radius, angle } = this.compass;
    const px = nx + Math.cos(angle) * radius;
    const py = ny + Math.sin(angle) * radius;

    const midX = (nx + px) * 0.5;
    const midY = (ny + py) * 0.5;

    // Compass leg length L scales naturally with radius but stays at least 175 world px
    const legLen = Math.max(175, radius * 0.92);
    const halfSpan = radius * 0.5;
    const apexHeight = Math.sqrt(Math.max(45 * 45, legLen * legLen - halfSpan * halfSpan));

    // Unit vector from Needle to Pencil, and its upward perpendicular
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    // Choose the perpendicular that points generally upward on screen (-Y)
    let perpX = uy;
    let perpY = -ux;
    if (perpY > 0) {
      perpX = -perpX;
      perpY = -perpY;
    }

    const hx = midX + perpX * apexHeight;
    const hy = midY + perpY * apexHeight;

    // Top handle stem tip
    const stemTipX = hx + perpX * 32;
    const stemTipY = hy + perpY * 32;

    return {
      nx,
      ny,
      px,
      py,
      hx,
      hy,
      stemTipX,
      stemTipY,
      perpX,
      perpY,
      midX,
      midY
    };
  }

  hitTestCompass(worldX, worldY, zoom) {
    if (!this.compass.visible) return null;
    const geom = this.getCompassGeometryWorld();
    const hitR = 24 / zoom;

    // Close '✕' button next to hinge
    const closeX = geom.hx - geom.perpY * (26 / zoom);
    const closeY = geom.hy + geom.perpX * (26 / zoom);
    if (Math.hypot(worldX - closeX, worldY - closeY) <= 13 / zoom) {
      return 'close';
    }

    // 1. Needle Point Zone (Hover/Drag to reposition compass & snap to intersections)
    if (Math.hypot(worldX - geom.nx, worldY - geom.ny) <= hitR * 1.15) {
      return 'needle';
    }

    // 2. Pencil / Lead Tip Zone (Drag to extend/contract radius)
    if (Math.hypot(worldX - geom.px, worldY - geom.py) <= hitR * 1.15) {
      return 'pencil';
    }

    // 3. Top Knurled Head / Hinge Zone (Drag to sweep & draw arc)
    if (
      Math.hypot(worldX - geom.hx, worldY - geom.hy) <= hitR * 1.3 ||
      Math.hypot(worldX - geom.stemTipX, worldY - geom.stemTipY) <= hitR * 1.3
    ) {
      return 'head';
    }

    // Also allow grabbing along the needle leg near the needle to move, or pencil leg to adjust radius
    const distNeedleLeg = this.inkEngine.pointToSegmentDistance(
      worldX,
      worldY,
      geom.nx,
      geom.ny,
      geom.hx,
      geom.hy
    );
    if (distNeedleLeg <= 10 / zoom) {
      return 'needle';
    }

    const distPencilLeg = this.inkEngine.pointToSegmentDistance(
      worldX,
      worldY,
      geom.px,
      geom.py,
      geom.hx,
      geom.hy
    );
    if (distPencilLeg <= 10 / zoom) {
      return 'pencil';
    }

    return null;
  }

  hitTestProtractor(worldX, worldY, zoom) {
    if (!this.protractor.visible) return null;
    const dx = worldX - this.protractor.x;
    const dy = worldY - this.protractor.y;
    const cos = Math.cos(-this.protractor.angle);
    const sin = Math.sin(-this.protractor.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const r = Math.hypot(lx, ly);
    const R = this.protractor.radius;

    // Close button at top-right of baseline
    if (Math.hypot(lx - (R - 22), ly - -22) <= 14 / zoom) {
      return 'close';
    }
    // Snap Toggle Pill on Protractor crossbar (lx in [-55, 55], ly in [-48, -24])
    if (Math.abs(lx) <= 58 && ly >= -52 && ly <= -22) {
      return 'toggle-snap';
    }
    // Step size cycle button (1° / 5° / 15°) at (lx in [65, 110], ly in [-52, -22])
    if (lx >= 62 && lx <= 112 && ly >= -52 && ly <= -22) {
      return 'cycle-step';
    }
    // Rotation handle at 90° top apex (lx = 0, ly = -R + 18)
    if (Math.hypot(lx - 0, ly - -(R - 18)) <= 18 / zoom) {
      return 'rotate';
    }
    // Scale handle at right baseline corner (lx = R - 16, ly = 0)
    if (Math.hypot(lx - (R - 16), ly - 0) <= 18 / zoom) {
      return 'scale';
    }
    // Protractor semicircular body (only grab body when in 'select' mode OR clicking inside the inner window)
    if (ly <= 12 && ly >= -R && r <= R) {
      const activeTool = store.getState().activeTool;
      if (activeTool === 'select' || r < R * 0.78) {
        return 'move';
      }
    }
    return null;
  }

  hitTestRuler(worldX, worldY, zoom) {
    if (!this.ruler.visible) return null;
    const dx = worldX - this.ruler.x;
    const dy = worldY - this.ruler.y;
    const cos = Math.cos(-this.ruler.angle);
    const sin = Math.sin(-this.ruler.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const halfL = this.ruler.length / 2;
    const halfH = this.ruler.height / 2;

    if (Math.abs(lx) > halfL + 14 / zoom || Math.abs(ly) > halfH) return null;

    // Close button near center-right
    if (Math.hypot(lx - (halfL - 22), ly - -(halfH - 14)) <= 12 / zoom) {
      return 'close';
    }
    // Left rotation/resize handle
    if (Math.hypot(lx - -(halfL - 26), ly) <= 18 / zoom) {
      return 'rotate-left';
    }
    // Right rotation/resize handle
    if (Math.hypot(lx - (halfL - 26), ly) <= 18 / zoom) {
      return 'rotate-right';
    }
    return 'move';
  }

  commitCompassArcToFabric() {
    const { nx, ny, radius, arcStartAngle, arcSweepAngle } = this.compass;
    if (Math.abs(arcSweepAngle) < 0.015) return;

    const { fabric } = window;
    const style = this.inkEngine.resolveActiveInkStyle();

    const numSteps = Math.max(24, Math.ceil((Math.abs(arcSweepAngle) * radius) / 4));
    const cmds = [];
    for (let i = 0; i <= numSteps; i += 1) {
      const t = i / numSteps;
      const a = arcStartAngle + arcSweepAngle * t;
      const x = nx + Math.cos(a) * radius;
      const y = ny + Math.sin(a) * radius;
      cmds.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
    }

    const arcPath = new fabric.Path(cmds.join(' '), {
      fill: null,
      stroke: style.color,
      strokeWidth: style.width,
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      objectCaching: true,
      perPixelTargetFind: true
    });

    this.inkEngine.alignFabricPathToWorldOrigin(arcPath);

    stampOmniMetadata(arcPath, {
      omniId: generateOmniId('compass-arc'),
      omniType: 'ink',
      brushType: 'ballpoint',
      autoContrast: style.autoContrast,
      baseStrokeColor: style.baseStrokeColor,
      baseStrokeWidth: style.width,
      perPixelTargetFind: true
    });

    arcPath.set('compassArcMeta', {
      cx: nx,
      cy: ny,
      r: radius,
      startAngle: arcStartAngle,
      endAngle: arcStartAngle + arcSweepAngle,
      initLeft: arcPath.left,
      initTop: arcPath.top
    });

    applyObjectInteractionState(arcPath);
    this.canvas.add(arcPath);

    // Also place a subtle center crosshair dot if no point exists at the needle center yet
    this.refreshBoardIntersectionsCache();
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(arcPath);
    historyManager.saveState('compass:arc-drawn');
    this.boardManager.scheduleThumbnailUpdate();
  }

  bindGeometryPointerAndRenderHooks() {
    const upperEl = this.canvas.upperCanvasEl;

    // 1. Capture-phase pointerdown so interacting with Compass / Ruler / Protractor handles
    //    never triggers unwanted ink strokes or marquee boxes underneath!
    upperEl.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (!this.ruler.visible && !this.protractor.visible && !this.compass.visible) return;

        const worldPt = this.rawClientToWorld(e.clientX, e.clientY);
        const zoom = this.canvas.getZoom() || 1;

        // Priority 1: Hit-test 2D Compass (Needle, Pencil, Top Knurled Head, Close)
        const compassHit = this.hitTestCompass(worldPt.x, worldPt.y, zoom);
        if (compassHit) {
          e.preventDefault();
          e.stopPropagation();
          if (compassHit === 'close') {
            this.compass.visible = false;
            this.syncGeometryButtonsUI();
            this.emitGeometryLiveState(true);
            this.canvas.requestRenderAll();
            return;
          }

          this.refreshBoardIntersectionsCache();
          this.compass.activeDragZone = compassHit;

          if (compassHit === 'head') {
            // Dragging the Top Knurled Head begins revolving & drawing the live arc!
            this.compass.isDrawingArc = true;
            this.compass.arcStartAngle = this.compass.angle;
            this.compass.arcSweepAngle = 0;
            this.compass.lastPointerAngle = Math.atan2(
              worldPt.y - this.compass.ny,
              worldPt.x - this.compass.nx
            );
          }

          this.activeInstrumentDrag = {
            instrument: 'compass',
            zone: compassHit,
            pointerId: e.pointerId,
            offsetX: worldPt.x - this.compass.nx,
            offsetY: worldPt.y - this.compass.ny
          };
          try {
            upperEl.setPointerCapture(e.pointerId);
          } catch (_) {}
          this.emitGeometryLiveState(true);
          this.canvas.requestRenderAll();
          return;
        }

        // Priority 2: Hit-test Protractor
        const protHit = this.hitTestProtractor(worldPt.x, worldPt.y, zoom);
        if (protHit) {
          e.preventDefault();
          e.stopPropagation();
          if (protHit === 'close') {
            this.protractor.visible = false;
            this.syncGeometryButtonsUI();
            this.emitGeometryLiveState(true);
            this.canvas.requestRenderAll();
            return;
          }
          if (protHit === 'toggle-snap') {
            this.protractor.snapToAngle = !this.protractor.snapToAngle;
            if (this.onToast) {
              this.onToast(
                this.protractor.snapToAngle
                  ? `📐 Protractor Angle Snap: ON (${this.protractor.snapStepDeg}°)`
                  : '📐 Protractor Angle Snap: OFF (Freehand)'
              );
            }
            this.emitGeometryLiveState(true);
            this.canvas.requestRenderAll();
            return;
          }
          if (protHit === 'cycle-step') {
            const steps = [1, 5, 15];
            const nextIdx = (steps.indexOf(this.protractor.snapStepDeg) + 1) % steps.length;
            this.protractor.snapStepDeg = steps[nextIdx];
            this.protractor.snapToAngle = true;
            if (this.onToast) {
              this.onToast(`📐 Protractor Snap Increment: ${this.protractor.snapStepDeg}°`);
            }
            this.emitGeometryLiveState(true);
            this.canvas.requestRenderAll();
            return;
          }

          this.activeInstrumentDrag = {
            instrument: 'protractor',
            zone: protHit,
            pointerId: e.pointerId,
            offsetX: worldPt.x - this.protractor.x,
            offsetY: worldPt.y - this.protractor.y,
            startAngle: this.protractor.angle,
            startPointerAngle: Math.atan2(
              worldPt.y - this.protractor.y,
              worldPt.x - this.protractor.x
            )
          };
          try {
            upperEl.setPointerCapture(e.pointerId);
          } catch (_) {}
          this.emitGeometryLiveState(true);
          return;
        }

        // Priority 3: Hit-test Straightedge Ruler
        const rulerHit = this.hitTestRuler(worldPt.x, worldPt.y, zoom);
        if (rulerHit) {
          e.preventDefault();
          e.stopPropagation();
          if (rulerHit === 'close') {
            this.ruler.visible = false;
            this.syncGeometryButtonsUI();
            this.emitGeometryLiveState(true);
            this.canvas.requestRenderAll();
            return;
          }

          const cos = Math.cos(this.ruler.angle);
          const sin = Math.sin(this.ruler.angle);
          const halfL = this.ruler.length / 2;
          // Pivot around the opposite end when dragging a rotation handle!
          const pivotX =
            rulerHit === 'rotate-right'
              ? this.ruler.x - cos * halfL
              : this.ruler.x + cos * halfL;
          const pivotY =
            rulerHit === 'rotate-right'
              ? this.ruler.y - sin * halfL
              : this.ruler.y + sin * halfL;

          this.activeInstrumentDrag = {
            instrument: 'ruler',
            zone: rulerHit,
            pointerId: e.pointerId,
            offsetX: worldPt.x - this.ruler.x,
            offsetY: worldPt.y - this.ruler.y,
            pivotX,
            pivotY
          };
          try {
            upperEl.setPointerCapture(e.pointerId);
          } catch (_) {}
          this.emitGeometryLiveState(true);
          return;
        }
      },
      { capture: true }
    );

    // 2. Window pointermove for dragging Compass zones, Ruler, or Protractor + Hover Highlighting
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.ruler.visible && !this.protractor.visible && !this.compass.visible) return;
        const worldPt = this.rawClientToWorld(e.clientX, e.clientY);
        const zoom = this.canvas.getZoom() || 1;

        if (!this.activeInstrumentDrag) {
          if (this.compass.visible && e.buttons === 0) {
            const hover = this.hitTestCompass(worldPt.x, worldPt.y, zoom);
            if (hover !== this.compass.hoverZone) {
              this.compass.hoverZone = hover;
              this.inkEngine.scheduleLiveOverlayRepaint();
            }
          }
          return;
        }

        if (e.pointerId !== this.activeInstrumentDrag.pointerId) return;
        e.preventDefault();
        e.stopPropagation();

        const drag = this.activeInstrumentDrag;

        if (drag.instrument === 'compass') {
          if (drag.zone === 'needle') {
            let targetX = worldPt.x - drag.offsetX;
            let targetY = worldPt.y - drag.offsetY;
            const snap = !e.altKey ? this.findClosestGeometricSnapPoint(targetX, targetY, 20) : null;
            if (snap) {
              targetX = snap.x;
              targetY = snap.y;
              this.compass.snappedPoint = snap;
            } else {
              this.compass.snappedPoint = null;
            }
            this.compass.nx = targetX;
            this.compass.ny = targetY;
          } else if (drag.zone === 'pencil') {
            let targetX = worldPt.x;
            let targetY = worldPt.y;
            const snap = !e.altKey ? this.findClosestGeometricSnapPoint(targetX, targetY, 18) : null;
            if (snap) {
              targetX = snap.x;
              targetY = snap.y;
              this.compass.snappedPoint = snap;
            } else {
              this.compass.snappedPoint = null;
            }
            const dx = targetX - this.compass.nx;
            const dy = targetY - this.compass.ny;
            this.compass.radius = Math.max(20, Math.min(950, Math.hypot(dx, dy)));
            this.compass.angle = Math.atan2(dy, dx);
          } else if (drag.zone === 'head') {
            const curPointerAngle = Math.atan2(
              worldPt.y - this.compass.ny,
              worldPt.x - this.compass.nx
            );
            const delta = shortestAngleDelta(this.compass.lastPointerAngle, curPointerAngle);
            this.compass.lastPointerAngle = curPointerAngle;
            this.compass.arcSweepAngle = Math.max(
              -Math.PI * 2,
              Math.min(Math.PI * 2, this.compass.arcSweepAngle + delta)
            );
            this.compass.angle = this.compass.arcStartAngle + this.compass.arcSweepAngle;
          }
          this.emitGeometryLiveState(false);
          this.inkEngine.scheduleLiveOverlayRepaint();
          return;
        }

        if (drag.instrument === 'protractor') {
          if (drag.zone === 'move') {
            let tx = worldPt.x - drag.offsetX;
            let ty = worldPt.y - drag.offsetY;
            const snap = !e.altKey ? this.findClosestGeometricSnapPoint(tx, ty, 16) : null;
            if (snap) {
              tx = snap.x;
              ty = snap.y;
            }
            this.protractor.x = tx;
            this.protractor.y = ty;
          } else if (drag.zone === 'rotate') {
            const curAngle = Math.atan2(
              worldPt.y - this.protractor.y,
              worldPt.x - this.protractor.x
            );
            let nextAngle = drag.startAngle + (curAngle - drag.startPointerAngle);
            if (e.shiftKey) {
              const step = (15 * Math.PI) / 180;
              nextAngle = Math.round(nextAngle / step) * step;
            }
            this.protractor.angle = nextAngle;
          } else if (drag.zone === 'scale') {
            const dist = Math.hypot(
              worldPt.x - this.protractor.x,
              worldPt.y - this.protractor.y
            );
            this.protractor.radius = Math.max(110, Math.min(480, dist));
          }
          this.emitGeometryLiveState(false);
          this.inkEngine.scheduleLiveOverlayRepaint();
          return;
        }

        if (drag.instrument === 'ruler') {
          if (drag.zone === 'move') {
            this.ruler.x = worldPt.x - drag.offsetX;
            this.ruler.y = worldPt.y - drag.offsetY;
          } else if (drag.zone === 'rotate-right' || drag.zone === 'rotate-left') {
            const dx = worldPt.x - drag.pivotX;
            const dy = worldPt.y - drag.pivotY;
            let ang =
              drag.zone === 'rotate-right' ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx);
            if (e.shiftKey) {
              const step = (15 * Math.PI) / 180;
              ang = Math.round(ang / step) * step;
            }
            const newLen = Math.max(220, Math.min(1100, Math.hypot(dx, dy)));
            this.ruler.angle = ang;
            this.ruler.length = newLen;
            const dirSign = drag.zone === 'rotate-right' ? 1 : -1;
            this.ruler.x = drag.pivotX + dirSign * Math.cos(ang) * (newLen / 2);
            this.ruler.y = drag.pivotY + dirSign * Math.sin(ang) * (newLen / 2);
          }
          this.emitGeometryLiveState(false);
          this.inkEngine.scheduleLiveOverlayRepaint();
        }
      },
      { capture: true }
    );

    // 3. Window pointerup: commit drawn Compass Arc if dragging 'head', and leave Compass where it is!
    const finishInstrumentDrag = (e) => {
      if (!this.activeInstrumentDrag) return;
      if (e.pointerId !== undefined && e.pointerId !== this.activeInstrumentDrag.pointerId) return;

      try {
        upperEl.releasePointerCapture(this.activeInstrumentDrag.pointerId);
      } catch (_) {}

      if (
        this.activeInstrumentDrag.instrument === 'compass' &&
        this.activeInstrumentDrag.zone === 'head' &&
        this.compass.isDrawingArc
      ) {
        this.commitCompassArcToFabric();
      }

      this.compass.isDrawingArc = false;
      this.compass.arcSweepAngle = 0;
      this.compass.activeDragZone = null;
      this.compass.snappedPoint = null;
      this.activeInstrumentDrag = null;
      this.emitGeometryLiveState(true);
      this.inkEngine.scheduleLiveOverlayRepaint();
    };

    window.addEventListener('pointerup', finishInstrumentDrag, { capture: true });
    window.addEventListener('pointercancel', finishInstrumentDrag, { capture: true });

    // 4. Hook into InkEngine's live overlay renderer so all 3 instruments draw at 60 FPS
    //    during both static board renders AND live pen/compass strokes!
    const origRenderLiveStroke = this.inkEngine.renderLiveStroke.bind(this.inkEngine);
    this.inkEngine.renderLiveStroke = (ctx, viewportTransform) => {
      origRenderLiveStroke(ctx, viewportTransform);
      this.renderGeometryInstrumentsOverlay(ctx, viewportTransform);
    };
  }

  /**
   * Section B: Broadcasts live Ruler, Protractor & Compass state at ~35fps over WebRTC
   */
  emitGeometryLiveState(force = false) {
    if (this.isApplyingRemoteGeom) return;
    const now = performance.now();
    if (!force && now - this.lastGeomBroadcastTime < 28) return;
    this.lastGeomBroadcastTime = now;

    window.dispatchEvent(
      new CustomEvent('omni:geom-live-state', {
        detail: {
          ruler: { ...this.ruler },
          protractor: { ...this.protractor },
          compass: {
            ...this.compass,
            snappedPoint: this.compass.snappedPoint ? { ...this.compass.snappedPoint } : null
          }
        }
      })
    );
  }

  /**
   * Applies incoming live Ruler, Protractor & Compass coordinates from a connected peer
   */
  applyRemoteGeometryLiveState(payload) {
    if (!payload) return;
    this.isApplyingRemoteGeom = true;
    try {
      if (payload.ruler) Object.assign(this.ruler, payload.ruler);
      if (payload.protractor) Object.assign(this.protractor, payload.protractor);
      if (payload.compass) Object.assign(this.compass, payload.compass);
      this.syncGeometryButtonsUI();
      this.inkEngine.scheduleLiveOverlayRepaint();
    } finally {
      this.isApplyingRemoteGeom = false;
    }
  }

  renderGeometryInstrumentsOverlay(ctx, vpt) {
    if (!this.ruler.visible && !this.protractor.visible && !this.compass.visible) return;
    const zoom = vpt[0] || 1;

    ctx.save();
    ctx.translate(vpt[4], vpt[5]);
    ctx.scale(zoom, zoom);

    if (this.ruler.visible) {
      this.drawRulerWorld(ctx, zoom);
    }
    if (this.protractor.visible) {
      this.drawProtractorWorld(ctx, zoom);
    }
    if (this.compass.visible) {
      this.drawCompassWorld(ctx, zoom);
    }

    ctx.restore();
  }

  drawRulerWorld(ctx, zoom) {
    const { x, y, length, height, angle } = this.ruler;
    const halfL = length / 2;
    const halfH = height / 2;
    const deg = (((angle * 180) / Math.PI) % 360 + 360) % 360;
    const displayDeg = deg > 180 ? deg - 360 : deg;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Translucent Acrylic Straightedge Body
    ctx.fillStyle = 'rgba(30, 41, 59, 0.76)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-halfL, -halfH, length, height, 6);
    } else {
      ctx.rect(-halfL, -halfH, length, height);
    }
    ctx.fill();
    ctx.stroke();

    // Top Edge Metric Ticks (50px = 1cm, 5px = 1mm)
    ctx.strokeStyle = '#e2e8f0';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.max(9, 10 / Math.sqrt(zoom))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const usableLen = length - 40;
    const startX = -usableLen / 2;
    const totalMm = Math.floor(usableLen / 5);

    ctx.beginPath();
    for (let mm = 0; mm <= totalMm; mm += 1) {
      const tx = startX + mm * 5;
      const isCm = mm % 10 === 0;
      const isHalfCm = mm % 5 === 0;
      const tickH = isCm ? 14 : isHalfCm ? 9 : 5;
      ctx.moveTo(tx, -halfH);
      ctx.lineTo(tx, -halfH + tickH);
      if (isCm) {
        ctx.fillText(String(mm / 10), tx, -halfH + 16);
      }
    }
    ctx.lineWidth = 1.2 / zoom;
    ctx.stroke();

    // Center Readout Badge (Angle & Length in cm)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1 / zoom;
    ctx.beginPath();
    ctx.rect(-62, -4, 124, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = `800 10.5px "JetBrains Mono", Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${displayDeg.toFixed(1)}° • ${(usableLen / 50).toFixed(1)} cm`,
      0,
      6
    );

    // Left & Right Circular Rotation/Resize Handles
    [-halfL + 26, halfL - 26].forEach((hx) => {
      ctx.beginPath();
      ctx.arc(hx, 6, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
      ctx.lineWidth = 1.8 / zoom;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    });

    // Close '✕' button
    const cx = halfL - 22;
    const cy = -halfH + 14;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px Inter, sans-serif';
    ctx.fillText('✕', cx, cy + 0.5);

    ctx.restore();
  }

  drawProtractorWorld(ctx, zoom) {
    const { x, y, radius: R, angle, snapToAngle, snapStepDeg, activeRayAngleWorld } =
      this.protractor;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Semicircular Acrylic Body (Upper Half-Disk: angles -π to 0 in local space)
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI, 0, false);
    ctx.lineTo(R, 8);
    ctx.lineTo(-R, 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.fill();
    ctx.lineWidth = 2 / zoom;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();

    // Inner cutout arch
    ctx.beginPath();
    ctx.arc(0, -14, R * 0.42, Math.PI, 0, false);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();

    // Baseline & Origin Crosshair (0,0)
    ctx.beginPath();
    ctx.moveTo(-R + 8, 0);
    ctx.lineTo(R - 8, 0);
    ctx.moveTo(0, -R + 8);
    ctx.lineTo(0, 8);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.4 / zoom;
    ctx.stroke();

    // Origin Target Bullseye
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();

    // Degree Ticks (0° to 180°) & Dual-Direction Degree Labels every 10°
    ctx.strokeStyle = '#e2e8f0';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 9.5px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.beginPath();
    for (let deg = 0; deg <= 180; deg += 1) {
      const rad = -((deg * Math.PI) / 180);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const isTen = deg % 10 === 0;
      const isFive = deg % 5 === 0;
      const innerR = isTen ? R - 16 : isFive ? R - 10 : R - 5;

      ctx.moveTo(cos * innerR, sin * innerR);
      ctx.lineTo(cos * R, sin * R);

      if (isTen) {
        const labelR = R - 26;
        ctx.save();
        ctx.translate(cos * labelR, sin * labelR);
        ctx.rotate(rad + Math.PI / 2);
        ctx.fillText(String(deg), 0, 0);
        ctx.restore();
      }
    }
    ctx.lineWidth = 1.1 / zoom;
    ctx.stroke();

    // Toggleable Angle-Snap Pill Button on Protractor Crossbar
    ctx.fillStyle = snapToAngle ? '#2563eb' : '#334155';
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.2 / zoom;
    ctx.beginPath();
    ctx.rect(-55, -46, 110, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 9.5px Inter, sans-serif';
    ctx.fillText(snapToAngle ? `🧲 Snap: ON` : '🧲 Snap: OFF', 0, -36);

    // Step Increment Pill (1° / 5° / 15°)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.rect(62, -46, 44, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`${snapStepDeg}° ▾`, 84, -36);

    // Top 90° Rotation Handle & Right Scale Handle
    ctx.beginPath();
    ctx.arc(0, -(R - 18), 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(R - 16, 0, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#2563eb';
    ctx.fill();
    ctx.stroke();

    // Close '✕' button
    ctx.beginPath();
    ctx.arc(R - 22, -22, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('✕', R - 22, -21.5);

    ctx.restore();

    // Live Snapped Angle Guide Ray when drawing with Pen tool!
    if (typeof activeRayAngleWorld === 'number') {
      const relDeg =
        ((-(activeRayAngleWorld - angle) * 180) / Math.PI + 360) % 360;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2 / zoom;
      ctx.moveTo(x, y);
      ctx.lineTo(
        x + Math.cos(activeRayAngleWorld) * (R + 65),
        y + Math.sin(activeRayAngleWorld) * (R + 65)
      );
      ctx.stroke();
      ctx.setLineDash([]);

      const lx = x + Math.cos(activeRayAngleWorld) * (R * 0.62);
      const ly = y + Math.sin(activeRayAngleWorld) * (R * 0.62);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx - 26, ly - 10, 52, 20);
      ctx.fillStyle = '#fde047';
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${relDeg.toFixed(0)}°`, lx, ly);
      ctx.restore();
    }
  }

  drawCompassWorld(ctx, zoom) {
    const geom = this.getCompassGeometryWorld();
    const {
      nx,
      ny,
      px,
      py,
      hx,
      hy,
      stemTipX,
      stemTipY,
      perpX,
      perpY,
      midX,
      midY
    } = geom;
    const {
      radius,
      angle,
      hoverZone,
      activeDragZone,
      snappedPoint,
      isDrawingArc,
      arcStartAngle,
      arcSweepAngle
    } = this.compass;

    ctx.save();

    // 1. Subtle Dashed Guide Circle + Radius Line (Needle -> Pencil)
    ctx.beginPath();
    ctx.setLineDash([5 / zoom, 5 / zoom]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1.2 / zoom;
    ctx.arc(nx, ny, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(px, py);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. If currently dragging the Top Knurled Head ('head'), render the live ink arc being swept!
    if (isDrawingArc && Math.abs(arcSweepAngle) > 0.005) {
      const style = this.inkEngine.resolveActiveInkStyle();
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        nx,
        ny,
        radius,
        arcStartAngle,
        arcStartAngle + arcSweepAngle,
        arcSweepAngle < 0
      );
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // 3. Highlight any Snapped Geometric Intersection Point with a glowing target reticle!
    if (snappedPoint) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(snappedPoint.x, snappedPoint.y, 13 / zoom, 0, Math.PI * 2);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5 / zoom;
      ctx.stroke();

      ctx.fillStyle = '#065f46';
      ctx.fillRect(snappedPoint.x + 12 / zoom, snappedPoint.y - 22 / zoom, 92, 18);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = '800 10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `🧲 ${snappedPoint.kind}`,
        snappedPoint.x + 16 / zoom,
        snappedPoint.y - 13 / zoom
      );
      ctx.restore();
    }

    // 4. Compass Stabilizer Crossbar between the two legs
    const barN = { x: (nx + hx) * 0.5, y: (ny + hy) * 0.5 };
    const barP = { x: (px + hx) * 0.5, y: (py + hy) * 0.5 };
    ctx.beginPath();
    ctx.moveTo(barN.x, barN.y);
    ctx.lineTo(barP.x, barP.y);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4 / zoom;
    ctx.stroke();

    // 5. Left Leg: Needle Leg (Hinge -> Needle Point)
    const isNeedleActive = hoverZone === 'needle' || activeDragZone === 'needle';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(nx, ny);
    ctx.strokeStyle = isNeedleActive ? '#38bdf8' : '#cbd5e1';
    ctx.lineWidth = 7 / zoom;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sharp Steel Needle Tip + Hover Target Ring (Zone 1)
    ctx.beginPath();
    ctx.arc(nx, ny, isNeedleActive ? 14 / zoom : 9 / zoom, 0, Math.PI * 2);
    ctx.fillStyle = isNeedleActive
      ? 'rgba(56, 189, 248, 0.28)'
      : 'rgba(15, 23, 42, 0.55)';
    ctx.fill();
    ctx.lineWidth = 2 / zoom;
    ctx.strokeStyle = isNeedleActive ? '#38bdf8' : '#94a3b8';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(nx, ny, 3.5 / zoom, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();

    // 6. Right Leg: Pencil / Lead Leg (Hinge -> Pencil Tip)
    const isPencilActive = hoverZone === 'pencil' || activeDragZone === 'pencil';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(px, py);
    ctx.strokeStyle = isPencilActive ? '#f59e0b' : '#94a3b8';
    ctx.lineWidth = 7 / zoom;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Pencil Holder Ring + Lead Tip (Zone 2: Drag to extend radius)
    ctx.beginPath();
    ctx.arc(px, py, isPencilActive ? 14 / zoom : 10 / zoom, 0, Math.PI * 2);
    ctx.fillStyle = isPencilActive
      ? 'rgba(245, 158, 11, 0.32)'
      : 'rgba(245, 158, 11, 0.16)';
    ctx.fill();
    ctx.lineWidth = 2.2 / zoom;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    const activeInkColor = this.inkEngine.resolveActiveInkStyle().color;
    ctx.beginPath();
    ctx.arc(px, py, 4 / zoom, 0, Math.PI * 2);
    ctx.fillStyle = activeInkColor;
    ctx.fill();

    // 7. Top Knurled Head / Hinge (Zone 3: Drag to revolve & draw arcs!)
    const isHeadActive = hoverZone === 'head' || activeDragZone === 'head';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(stemTipX, stemTipY);
    ctx.strokeStyle = isHeadActive ? '#22c55e' : '#eab308';
    ctx.lineWidth = 11 / zoom;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx, hy, isHeadActive ? 15 / zoom : 12 / zoom, 0, Math.PI * 2);
    ctx.fillStyle = isHeadActive ? '#16a34a' : '#1e293b';
    ctx.fill();
    ctx.lineWidth = 2.5 / zoom;
    ctx.strokeStyle = isHeadActive ? '#86efac' : '#facc15';
    ctx.stroke();

    // Close '✕' button next to Compass Hinge
    const closeX = hx - perpY * (26 / zoom);
    const closeY = hy + perpX * (26 / zoom);
    ctx.beginPath();
    ctx.arc(closeX, closeY, 8.5 / zoom, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${10 / zoom}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✕', closeX, closeY + 0.5 / zoom);

    // 8. Radius & Zone Hint Readout Pill along the Radius Line
    ctx.save();
    ctx.translate(midX, midY);
    let textRot = angle;
    if (textRot > Math.PI / 2 || textRot < -Math.PI / 2) {
      textRot += Math.PI;
    }
    ctx.rotate(textRot);

    const rCm = (radius / 50).toFixed(2);
    const sweepDeg = ((Math.abs(arcSweepAngle) * 180) / Math.PI).toFixed(1);
    const labelStr = isDrawingArc
      ? `R = ${rCm} cm • Sweep: ${sweepDeg}°`
      : hoverZone === 'needle'
      ? `Needle: Drag to Move (Snaps to Intersections)`
      : hoverZone === 'pencil'
      ? `Pencil: Drag to Set Radius (R = ${rCm} cm)`
      : hoverZone === 'head'
      ? `Top Head: Drag to Sweep & Draw Arc!`
      : `R = ${rCm} cm (${Math.round(radius)}px)`;

    const pillW = Math.max(120, labelStr.length * 6.4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1 / zoom;
    ctx.fillRect(-pillW / 2, 8, pillW, 18);
    ctx.strokeRect(-pillW / 2, 8, pillW, 18);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10px "JetBrains Mono", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelStr, 0, 17);
    ctx.restore();

    ctx.restore();
  }
}

export function initGeometryTools(omniApp) {
  return new GeometryToolsFeature(omniApp);
}

export default initGeometryTools;