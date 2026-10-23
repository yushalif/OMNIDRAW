/**
 * OmniBoard PWA — Hardware Stylus Pressure, Blinking Laser, Multi-Mode Eraser & Shape Drawing Engine (js/inking/ink-engine.js)
 * Implements:
 *  - Step 2.1: Hardware Stylus Pressure Engine (ballpoint, fountain Brush Pen, calligraphy) + Chisel Multiply Marker
 *  - Step 2.2: Note 3 Disappearing Blinking Laser Ink ('laser' / L) — neon-cored path that pulses 3x upon pen-up
 *              and fades out over 500ms without ever polluting Undo/Redo or page thumbnails (`disappearingInk: true`).
 *  - Step 2.3: Multi-Mode Eraser Engine ('eraser' / E):
 *              1. 'stroke' (Whole Stroke): erases touched strokes/unlocked objects immediately
 *              2. 'split' (Point Split): geometrically splits paths at the exact eraser intersection radius
 *              3. 'lasso' (Lasso Loop): closed dashed loop batch-deleting inside/intersecting objects
 *              4. 'palm' (Palm Wipe): wide flat-palm classroom wipe area
 *  - Phase 3: Interactive Note 3 Connectors, Polygons & 3D Geometric Solids ('shapes' / S)
 * Allowed imports: state.js, custom-objects.js
 */

import {
  store,
  BOARD_THEMES,
  NEUTRAL_DARK_INK,
  resolveAutoContrastColor
} from '../core/state.js';
import {
  stampOmniMetadata,
  generateOmniId,
  buildPhase3ShapeGroup
} from '../canvas/custom-objects.js';

const CALLIGRAPHY_NIB_ANGLE = Math.PI / 4;

export class InkEngine {
  constructor(fabricCanvas, overlayCanvas, onMutationCommitted) {
    this.canvas = fabricCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.onMutationCommitted = onMutationCommitted;

    this.isDrawing = false;
    this.activePointerId = null;
    this.points = []; // { x, y, pressure, time }
    this.cursorWorldPos = null;
    this.upperCanvasEl = null;

    // Step 2.2: Disappearing Blinking Laser trails managed in screen/world overlay
    // Each trail: { id, points, color, width, releasedAt, phase }
    this.laserTrails = [];
    this.laserAnimFrame = null;

    // Step 2.3: Eraser state
    this.eraserMutatedDuringDrag = false;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);

    this.attachPointerListeners();
  }

  attachPointerListeners() {
    this.upperCanvasEl = this.canvas.upperCanvasEl;
    if (!this.upperCanvasEl) return;

    this.upperCanvasEl.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: false });
    window.addEventListener('pointercancel', this.handlePointerCancel, { passive: false });
  }

  isInteractiveToolActive() {
    const state = store.getState();
    if (state.isSpacePanning) return false;
    return (
      state.activeTool === 'pen' ||
      state.activeTool === 'highlighter' ||
      state.activeTool === 'laser' ||
      state.activeTool === 'eraser' ||
      state.activeTool === 'shapes'
    );
  }

  clientToWorld(clientX, clientY) {
    const rect = this.upperCanvasEl.getBoundingClientRect();
    const screenX = clientX - rect.left;
    const screenY = clientY - rect.top;
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    return {
      x: (screenX - vpt[4]) / zoom,
      y: (screenY - vpt[5]) / zoom
    };
  }

  extractPressure(e) {
    const state = store.getState();
    const pointerType = e.pointerType || 'mouse';
    if (!state.usePressure) return 0.5;
    if (pointerType === 'pen') {
      return Math.max(0.05, Math.min(1.0, e.pressure || 0.5));
    }
    if (typeof e.pressure === 'number' && e.pressure > 0 && e.pressure !== 0.5) {
      return Math.max(0.1, Math.min(1.0, e.pressure));
    }
    return 0.55;
  }

  resolveActiveInkStyle() {
    const state = store.getState();
    const theme = BOARD_THEMES[state.theme] || BOARD_THEMES.daylight;

    if (state.activeTool === 'highlighter') {
      return {
        tool: 'highlighter',
        brushType: 'chisel',
        color: state.highlighterColor,
        baseStrokeColor: state.highlighterColor,
        autoContrast: false,
        width: state.highlighterWidth,
        opacity: state.highlighterOpacity,
        composite: theme.isDark ? 'screen' : 'multiply'
      };
    }

    if (state.activeTool === 'laser') {
      return {
        tool: 'laser',
        brushType: 'laser',
        color: state.laserColor,
        baseStrokeColor: state.laserColor,
        autoContrast: false,
        width: state.laserWidth,
        opacity: 1.0,
        composite: 'source-over'
      };
    }

    const isAuto = state.penAutoContrast || state.penColor === 'AUTO';
    const resolvedColor = isAuto
      ? resolveAutoContrastColor(state.theme)
      : state.penColor;

    return {
      tool: 'pen',
      brushType: state.penBrushType || 'fountain',
      color: resolvedColor,
      baseStrokeColor: isAuto ? NEUTRAL_DARK_INK : state.penColor,
      autoContrast: isAuto,
      width: state.penWidth,
      opacity: 1.0,
      composite: 'source-over'
    };
  }

  handlePointerDown(e) {
    if (!this.isInteractiveToolActive()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    e.preventDefault();
    e.stopPropagation();

    const pressure = this.extractPressure(e);
    store.setState(
      {
        livePressure: pressure,
        pointerType: e.pointerType || 'mouse'
      },
      'ink:pressure'
    );

    const worldPt = this.clientToWorld(e.clientX, e.clientY);
    this.cursorWorldPos = worldPt;
    this.isDrawing = true;
    this.activePointerId = e.pointerId;
    this.eraserMutatedDuringDrag = false;
    this.points = [
      {
        x: worldPt.x,
        y: worldPt.y,
        pressure,
        time: performance.now(),
        shiftKey: Boolean(e.shiftKey)
      }
    ];

    try {
      this.upperCanvasEl.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore synthetic event capture errors
    }

    if (store.getState().activeTool === 'eraser') {
      this.applyEraserStep(worldPt);
    }

    this.canvas.requestRenderAll();
  }

  handlePointerMove(e) {
    if (!this.isInteractiveToolActive()) return;

    const worldPt = this.clientToWorld(e.clientX, e.clientY);
    this.cursorWorldPos = worldPt;

    if (!this.isDrawing) {
      if (e.pointerType === 'pen' && e.pressure > 0) {
        store.setState(
          { livePressure: this.extractPressure(e), pointerType: 'pen' },
          'ink:pressure'
        );
      }
      if (store.getState().activeTool === 'eraser') {
        this.canvas.requestRenderAll();
      }
      return;
    }

    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) {
      return;
    }

    e.preventDefault();

    const state = store.getState();

    // Shapes tool only needs start and current point
    if (state.activeTool === 'shapes') {
      const start = this.points[0];
      let endX = worldPt.x;
      let endY = worldPt.y;
      if (e.shiftKey) {
        // 15° angle snapping for arrows or 1:1 aspect ratio for solids
        const dx = endX - start.x;
        const dy = endY - start.y;
        const angle = Math.atan2(dy, dx);
        const snapAngle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        const dist = Math.hypot(dx, dy);
        endX = start.x + Math.cos(snapAngle) * dist;
        endY = start.y + Math.sin(snapAngle) * dist;
      }
      this.points[1] = {
        x: endX,
        y: endY,
        pressure: 0.5,
        time: performance.now()
      };
      this.canvas.requestRenderAll();
      return;
    }

    const events =
      typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0
        ? e.getCoalescedEvents()
        : [e];

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      const pt = this.clientToWorld(ev.clientX, ev.clientY);
      const rawPressure = this.extractPressure(ev);
      const last = this.points[this.points.length - 1];
      const dist = last ? Math.hypot(pt.x - last.x, pt.y - last.y) : 999;

      if (dist >= 0.65) {
        let effectivePressure = rawPressure;
        if (
          state.usePressure &&
          (ev.pointerType === 'mouse' || !ev.pointerType) &&
          last
        ) {
          const dt = Math.max(1, performance.now() - last.time);
          const velocity = dist / dt;
          effectivePressure = Math.max(0.28, Math.min(0.92, 0.78 - velocity * 0.14));
        }

        const newPt = {
          x: pt.x,
          y: pt.y,
          pressure: effectivePressure,
          time: performance.now()
        };
        this.points.push(newPt);

        if (state.activeTool === 'eraser') {
          this.applyEraserStep(newPt);
        }
      }
    }

    const latest = this.points[this.points.length - 1];
    if (latest) {
      store.setState(
        {
          livePressure: latest.pressure,
          pointerType: e.pointerType || 'mouse'
        },
        'ink:pressure'
      );
    }

    this.canvas.requestRenderAll();
  }

  handlePointerUp(e) {
    if (!this.isDrawing) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    this.isDrawing = false;
    this.activePointerId = null;
    store.setState({ livePressure: 0 }, 'ink:pressure');

    const tool = store.getState().activeTool;

    if (tool === 'pen' || tool === 'highlighter') {
      if (this.points.length > 0) {
        this.commitStrokeToFabric();
      }
    } else if (tool === 'laser') {
      if (this.points.length > 0) {
        this.commitBlinkingLaserStroke();
      }
    } else if (tool === 'eraser') {
      this.finishEraserGesture();
    } else if (tool === 'shapes') {
      this.commitShapeToFabric();
    }

    this.points = [];
    this.canvas.requestRenderAll();
  }

  handlePointerCancel() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    this.activePointerId = null;
    this.points = [];
    store.setState({ livePressure: 0 }, 'ink:pressure');
    this.canvas.requestRenderAll();
  }

  /**
   * ============================================================================
   * Step 2.2: Note 3 Disappearing Blinking Laser Ink ('laser' / L)
   * Pulses 3 times clearly upon pen-up, then fades out smoothly over 500ms.
   * Marked `disappearingInk: true` so it NEVER pollutes Undo/Redo or page thumbnails.
   * ============================================================================
   */
  commitBlinkingLaserStroke() {
    const state = store.getState();
    const svgPath = this.buildCenterlineSVG(this.points);
    const { fabric } = window;

    // Create temporary Fabric path marked disappearingInk: true
    const tempLaserObj = new fabric.Path(svgPath, {
      fill: null,
      stroke: state.laserColor,
      strokeWidth: state.laserWidth * 1.6,
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      selectable: false,
      evented: false,
      shadow: new fabric.Shadow({
        color: state.laserColor,
        blur: 18,
        offsetX: 0,
        offsetY: 0
      })
    });

    stampOmniMetadata(tempLaserObj, {
      omniId: generateOmniId('laser'),
      omniType: 'laser',
      brushType: 'laser',
      disappearingInk: true,
      autoContrast: false
    });

    this.canvas.add(tempLaserObj);

    const trail = {
      id: tempLaserObj.omniId,
      fabricObj: tempLaserObj,
      points: [...this.points],
      svgPath,
      color: state.laserColor,
      width: state.laserWidth,
      releasedAt: performance.now(),
      pulseDuration: 900, // 3 pulses at 300ms each
      fadeDuration: 500,  // 500ms smooth fade out
      opacity: 1.0
    };

    this.laserTrails.push(trail);
    this.startLaserAnimationLoop();
  }

  startLaserAnimationLoop() {
    if (this.laserAnimFrame) return;

    const step = (now) => {
      if (this.laserTrails.length === 0) {
        this.laserAnimFrame = null;
        this.canvas.requestRenderAll();
        return;
      }

      for (let i = this.laserTrails.length - 1; i >= 0; i -= 1) {
        const t = this.laserTrails[i];
        const elapsed = now - t.releasedAt;
        const totalDuration = t.pulseDuration + t.fadeDuration;

        if (elapsed >= totalDuration) {
          if (t.fabricObj) {
            this.canvas.remove(t.fabricObj);
          }
          this.laserTrails.splice(i, 1);
        } else if (elapsed < t.pulseDuration) {
          // 3 distinct neon blinks (3 cycles across 900ms)
          const cycleProgress = (elapsed / (t.pulseDuration / 3)) * Math.PI * 2;
          t.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(cycleProgress));
          if (t.fabricObj) {
            t.fabricObj.set('opacity', t.opacity);
          }
        } else {
          // Smooth 500ms fade out
          const fadeElapsed = elapsed - t.pulseDuration;
          t.opacity = Math.max(0, 1 - fadeElapsed / t.fadeDuration);
          if (t.fabricObj) {
            t.fabricObj.set('opacity', t.opacity);
          }
        }
      }

      this.canvas.requestRenderAll();
      this.laserAnimFrame = requestAnimationFrame(step);
    };

    this.laserAnimFrame = requestAnimationFrame(step);
  }

  /**
   * ============================================================================
   * Step 2.3: Multi-Mode Eraser Engine ('eraser' / E)
   * Modes: 'stroke' (Whole Stroke), 'split' (Point Split), 'lasso' (Lasso Loop), 'palm' (Palm Wipe)
   * ============================================================================
   */
  applyEraserStep(worldPt) {
    const state = store.getState();
    const mode = state.eraserMode || 'stroke';
    if (mode === 'lasso') {
      // Lasso deletes on pointerup
      return;
    }

    const radius =
      mode === 'palm'
        ? Math.max(45, state.eraserSize * 1.8)
        : Math.max(8, state.eraserSize / 2);

    if (mode === 'stroke' || mode === 'palm') {
      const objects = [...this.canvas.getObjects()];
      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (!obj || obj.omniLocked || obj.disappearingInk) continue;
        if (this.doesCircleIntersectObject(worldPt.x, worldPt.y, radius, obj)) {
          this.canvas.remove(obj);
          this.eraserMutatedDuringDrag = true;
        }
      }
    } else if (mode === 'split') {
      this.applyPointSplitEraserAt(worldPt.x, worldPt.y, radius);
    }
  }

  doesCircleIntersectObject(cx, cy, r, obj) {
    const br = obj.getBoundingRect(false, true);
    const closestX = Math.max(br.left, Math.min(cx, br.left + br.width));
    const closestY = Math.max(br.top, Math.min(cy, br.top + br.height));
    const bboxDist = Math.hypot(cx - closestX, cy - closestY);
    if (bboxDist > r) return false;

    // For path objects, check sampled coordinates along path commands for precision
    if (Array.isArray(obj.path) && obj.path.length > 0) {
      for (let i = 0; i < obj.path.length; i += 1) {
        const cmd = obj.path[i];
        const px = cmd[cmd.length - 2];
        const py = cmd[cmd.length - 1];
        if (typeof px === 'number' && typeof py === 'number') {
          if (Math.hypot(px - cx, py - cy) <= r + (obj.strokeWidth || 4)) {
            return true;
          }
        }
      }
      return false;
    }

    return true;
  }

  /**
   * Geometrically splits a Fabric.Path at the exact eraser circle intersection into independent sub-paths.
   */
  applyPointSplitEraserAt(cx, cy, radius) {
    const { fabric } = window;
    const objects = [...this.canvas.getObjects()];

    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || obj.omniLocked || obj.disappearingInk) continue;

      if (obj.type !== 'path' || !Array.isArray(obj.path)) {
        if (this.doesCircleIntersectObject(cx, cy, radius, obj)) {
          this.canvas.remove(obj);
          this.eraserMutatedDuringDrag = true;
        }
        continue;
      }

      const br = obj.getBoundingRect(false, true);
      if (
        cx + radius < br.left ||
        cx - radius > br.left + br.width ||
        cy + radius < br.top ||
        cy - radius > br.top + br.height
      ) {
        continue;
      }

      // Extract polyline anchors from path commands
      const pts = [];
      for (let k = 0; k < obj.path.length; k += 1) {
        const cmd = obj.path[k];
        if (cmd[0] === 'Z' || cmd[0] === 'z') continue;
        const x = cmd[cmd.length - 2];
        const y = cmd[cmd.length - 1];
        if (typeof x === 'number' && typeof y === 'number') {
          pts.push({ x, y });
        }
      }

      if (pts.length < 2) continue;

      // Densely interpolate segments so splitting works even on long straight segments
      const dense = [];
      for (let k = 0; k < pts.length - 1; k += 1) {
        const p1 = pts[k];
        const p2 = pts[k + 1];
        const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const steps = Math.max(1, Math.ceil(d / 6));
        for (let s = 0; s < steps; s += 1) {
          const t = s / steps;
          dense.push({
            x: p1.x + (p2.x - p1.x) * t,
            y: p1.y + (p2.y - p1.y) * t
          });
        }
      }
      dense.push(pts[pts.length - 1]);

      // Partition into surviving segments outside the eraser circle
      let hitAny = false;
      const segments = [];
      let currentSeg = [];

      for (let k = 0; k < dense.length; k += 1) {
        const p = dense[k];
        const inside = Math.hypot(p.x - cx, p.y - cy) <= radius;
        if (inside) {
          hitAny = true;
          if (currentSeg.length >= 2) {
            segments.push(currentSeg);
          }
          currentSeg = [];
        } else {
          currentSeg.push(p);
        }
      }
      if (currentSeg.length >= 2) {
        segments.push(currentSeg);
      }

      if (!hitAny) continue;

      this.canvas.remove(obj);
      this.eraserMutatedDuringDrag = true;

      const strokeWidth = Math.max(3, obj.strokeWidth || 5);
      const strokeColor = obj.stroke || obj.fill || '#1e293b';

      segments.forEach((seg) => {
        const svg = this.buildCenterlineSVG(seg);
        const subPath = new fabric.Path(svg, {
          fill: null,
          stroke: strokeColor,
          strokeWidth,
          strokeLineCap: obj.strokeLineCap || 'round',
          strokeLineJoin: obj.strokeLineJoin || 'round',
          opacity: obj.opacity ?? 1,
          globalCompositeOperation: obj.globalCompositeOperation || 'source-over',
          perPixelTargetFind: true
        });
        stampOmniMetadata(subPath, {
          omniId: generateOmniId(obj.omniType || 'ink'),
          omniType: obj.omniType || 'ink',
          brushType: obj.brushType || 'ballpoint',
          autoContrast: obj.autoContrast,
          baseStrokeColor: obj.baseStrokeColor,
          baseFillColor: obj.baseFillColor,
          perPixelTargetFind: true
        });
        this.canvas.add(subPath);
      });
    }
  }

  finishEraserGesture() {
    const state = store.getState();
    if (state.eraserMode === 'lasso' && this.points.length >= 3) {
      const poly = this.points;
      const objects = [...this.canvas.getObjects()];
      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (!obj || obj.omniLocked || obj.disappearingInk) continue;
        const br = obj.getBoundingRect(false, true);
        const center = { x: br.left + br.width / 2, y: br.top + br.height / 2 };
        const corners = [
          center,
          { x: br.left, y: br.top },
          { x: br.left + br.width, y: br.top },
          { x: br.left, y: br.top + br.height },
          { x: br.left + br.width, y: br.top + br.height }
        ];
        if (corners.some((pt) => this.isPointInPolygon(pt, poly))) {
          this.canvas.remove(obj);
          this.eraserMutatedDuringDrag = true;
        }
      }
    }

    if (this.eraserMutatedDuringDrag && typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(null, 'eraser:modified');
    }
    this.eraserMutatedDuringDrag = false;
  }

  isPointInPolygon(pt, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;

      const intersect =
        yi > pt.y !== yj > pt.y &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * ============================================================================
   * Phase 3: Commit Interactive Classroom Connector / Polygon / 3D Solid
   * ============================================================================
   */
  commitShapeToFabric() {
    if (this.points.length === 0) return;
    const state = store.getState();
    const start = this.points[0];
    const end = this.points[1] || { x: start.x + 160, y: start.y + 110 };

    const isAuto = state.shapeAutoContrast || state.shapeColor === 'AUTO';
    const strokeColor = isAuto
      ? resolveAutoContrastColor(state.theme)
      : state.shapeColor;

    const shapeGroup = buildPhase3ShapeGroup(
      state.shapeType,
      start.x,
      start.y,
      end.x,
      end.y,
      strokeColor,
      state.shapeStrokeWidth,
      isAuto
    );

    this.canvas.add(shapeGroup);
    this.canvas.setActiveObject(shapeGroup);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(shapeGroup, `shape:${state.shapeType}`);
    }
  }

  /**
   * ============================================================================
   * Step 2.1: Pen & Chisel Marker Geometry & Overlay Rendering
   * ============================================================================
   */
  computePointRadius(index, points, style, usePressure) {
    const baseRadius = Math.max(0.75, style.width / 2);
    const pt = points[index];
    const p = usePressure ? pt.pressure : 0.5;

    if (style.tool === 'highlighter' || style.tool === 'laser') {
      return baseRadius;
    }

    if (style.brushType === 'ballpoint') {
      const factor = usePressure ? 0.65 + p * 0.6 : 1.0;
      return baseRadius * factor;
    }

    if (style.brushType === 'fountain') {
      const factor = usePressure ? 0.18 + Math.pow(p, 1.15) * 1.67 : 1.0;
      return baseRadius * factor;
    }

    if (style.brushType === 'calligraphy') {
      const prev = points[Math.max(0, index - 1)];
      const next = points[Math.min(points.length - 1, index + 1)];
      const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
      const angleFactor = Math.abs(Math.sin(angle - CALLIGRAPHY_NIB_ANGLE));
      const nibMod = 0.26 + 1.35 * angleFactor;
      const pressureMod = usePressure ? 0.55 + p * 0.75 : 1.0;
      return baseRadius * nibMod * pressureMod;
    }

    return baseRadius;
  }

  buildVariableWidthOutlineSVG(points, style, usePressure) {
    if (points.length === 1) {
      const p0 = points[0];
      const r = this.computePointRadius(0, points, style, usePressure);
      return [
        `M ${(p0.x - r).toFixed(2)} ${p0.y.toFixed(2)}`,
        `A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(p0.x + r).toFixed(2)} ${p0.y.toFixed(2)}`,
        `A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(p0.x - r).toFixed(2)} ${p0.y.toFixed(2)}`,
        'Z'
      ].join(' ');
    }

    const leftPts = [];
    const rightPts = [];

    for (let i = 0; i < points.length; i += 1) {
      const curr = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      let dx = next.x - prev.x;
      let dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;

      const nx = -dy;
      const ny = dx;
      const r = this.computePointRadius(i, points, style, usePressure);

      leftPts.push({ x: curr.x + nx * r, y: curr.y + ny * r });
      rightPts.push({ x: curr.x - nx * r, y: curr.y - ny * r });
    }

    const cmds = [`M ${leftPts[0].x.toFixed(2)} ${leftPts[0].y.toFixed(2)}`];
    for (let i = 1; i < leftPts.length; i += 1) {
      const prev = leftPts[i - 1];
      const curr = leftPts[i];
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;
      cmds.push(`Q ${prev.x.toFixed(2)} ${prev.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
    }
    const lastLeft = leftPts[leftPts.length - 1];
    cmds.push(`L ${lastLeft.x.toFixed(2)} ${lastLeft.y.toFixed(2)}`);

    for (let i = rightPts.length - 1; i >= 0; i -= 1) {
      const curr = rightPts[i];
      cmds.push(`L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`);
    }
    cmds.push('Z');
    return cmds.join(' ');
  }

  buildCenterlineSVG(points) {
    if (points.length === 1) {
      const p = points[0];
      return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${(p.x + 0.5).toFixed(2)} ${p.y.toFixed(2)}`;
    }
    const cmds = [`M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`];
    for (let i = 1; i < points.length - 1; i += 1) {
      const curr = points[i];
      const next = points[i + 1];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      cmds.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
    }
    const last = points[points.length - 1];
    cmds.push(`L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
    return cmds.join(' ');
  }

  /**
   * Renders active live strokes, blinking neon laser cores, eraser cursor/lasso loop, and shape previews.
   */
  renderLiveStroke(ctx, viewportTransform) {
    const state = store.getState();

    ctx.save();
    ctx.translate(viewportTransform[4], viewportTransform[5]);
    ctx.scale(viewportTransform[0], viewportTransform[3]);

    // 1. Render glowing white inner cores for active disappearing laser trails
    for (let i = 0; i < this.laserTrails.length; i += 1) {
      const t = this.laserTrails[i];
      const path2d = new Path2D(t.svgPath);
      ctx.save();
      ctx.globalAlpha = t.opacity;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, t.width * 0.55);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
      ctx.restore();
    }

    // 2. Render Eraser cursor / Palm wipe rectangle / Lasso loop
    if (state.activeTool === 'eraser' && this.cursorWorldPos) {
      const mode = state.eraserMode || 'stroke';
      if (mode === 'lasso' && this.isDrawing && this.points.length >= 2) {
        const svg = this.buildCenterlineSVG(this.points) + ' Z';
        const path2d = new Path2D(svg);
        ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2 / viewportTransform[0];
        ctx.setLineDash([6 / viewportTransform[0], 4 / viewportTransform[0]]);
        ctx.fill(path2d);
        ctx.stroke(path2d);
      } else if (mode === 'palm') {
        const r = Math.max(45, state.eraserSize * 1.8);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2 / viewportTransform[0];
        ctx.beginPath();
        ctx.roundRect(
          this.cursorWorldPos.x - r * 0.75,
          this.cursorWorldPos.y - r,
          r * 1.5,
          r * 2,
          12
        );
        ctx.fill();
        ctx.stroke();
      } else {
        const r = Math.max(8, state.eraserSize / 2);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.22)';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.8 / viewportTransform[0];
        ctx.beginPath();
        ctx.arc(this.cursorWorldPos.x, this.cursorWorldPos.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (!this.isDrawing || this.points.length === 0) {
      ctx.restore();
      return;
    }

    // 3. Render live Phase 3 Shape bounding preview
    if (state.activeTool === 'shapes' && this.points.length >= 2) {
      const p0 = this.points[0];
      const p1 = this.points[1];
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / viewportTransform[0];
      ctx.setLineDash([6 / viewportTransform[0], 4 / viewportTransform[0]]);
      ctx.strokeRect(
        Math.min(p0.x, p1.x),
        Math.min(p0.y, p1.y),
        Math.abs(p1.x - p0.x),
        Math.abs(p1.y - p0.y)
      );
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (state.activeTool === 'eraser') {
      ctx.restore();
      return;
    }

    // 4. Render live Pen / Marker / Laser stroke
    const style = this.resolveActiveInkStyle();
    const usePressure = state.usePressure;

    ctx.globalAlpha = style.opacity;
    ctx.globalCompositeOperation = style.composite;

    if (style.tool === 'laser') {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width * 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, style.width * 0.55);
      ctx.stroke(path2d);
    } else if (style.tool === 'highlighter') {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'bevel';
      ctx.stroke(path2d);
    } else if (!usePressure && style.brushType === 'ballpoint') {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    } else {
      const outlineSvg = this.buildVariableWidthOutlineSVG(this.points, style, usePressure);
      const path2d = new Path2D(outlineSvg);
      ctx.fillStyle = style.color;
      ctx.fill(path2d);
    }

    ctx.restore();
  }

  commitStrokeToFabric() {
    const { fabric } = window;
    if (!fabric || this.points.length === 0) return;

    const style = this.resolveActiveInkStyle();
    const usePressure = store.getState().usePressure;
    const svgPath = this.buildCenterlineSVG(this.points);

    let totalRadius = 0;
    for (let i = 0; i < this.points.length; i += 1) {
      totalRadius += this.computePointRadius(i, this.points, style, usePressure);
    }
    const avgWidth = Math.max(1.5, (totalRadius / this.points.length) * 2);

    const isHighlighter = style.tool === 'highlighter';

    let fabricObj;
    if (
      !isHighlighter &&
      (style.brushType === 'fountain' ||
        style.brushType === 'calligraphy' ||
        (style.brushType === 'ballpoint' && usePressure))
    ) {
      const outlineSvg = this.buildVariableWidthOutlineSVG(this.points, style, usePressure);
      fabricObj = new fabric.Path(outlineSvg, {
        fill: style.color,
        stroke: style.color,
        strokeWidth: 0.6,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        opacity: style.opacity,
        perPixelTargetFind: true
      });
    } else {
      fabricObj = new fabric.Path(svgPath, {
        fill: null,
        stroke: style.color,
        strokeWidth: isHighlighter ? style.width : avgWidth,
        strokeLineCap: isHighlighter ? 'square' : 'round',
        strokeLineJoin: isHighlighter ? 'bevel' : 'round',
        opacity: style.opacity,
        globalCompositeOperation: style.composite,
        perPixelTargetFind: true
      });
    }

    stampOmniMetadata(fabricObj, {
      omniId: generateOmniId(isHighlighter ? 'hl' : 'ink'),
      omniType: isHighlighter ? 'highlighter' : 'ink',
      brushType: style.brushType,
      omniLocked: false,
      infiniteCloner: false,
      autoContrast: style.autoContrast,
      baseStrokeColor: style.baseStrokeColor,
      baseFillColor: style.baseStrokeColor,
      disappearingInk: false,
      createdAt: Date.now(),
      perPixelTargetFind: true
    });

    this.canvas.add(fabricObj);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(fabricObj, 'ink:stroke');
    }
  }
}

export default InkEngine;
