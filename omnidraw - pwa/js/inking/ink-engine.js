/**
 * OmniBoard PWA — Precision Freehand Inking & 4-Mode Vector Eraser Engine (js/inking/ink-engine.js)
 * Allowed imports: state.js, custom-objects.js
 */

import {
  store,
  BOARD_THEMES,
  resolveAutoContrastColor,
  NEUTRAL_DARK_INK
} from '../core/state.js';
import {
  stampOmniMetadata,
  generateOmniId,
  buildPhase3ShapeGroup,
  buildCustomPolygonOrZigzag,
  buildCartesianGraphGroup
} from '../canvas/custom-objects.js';

const CALLIGRAPHY_NIB_ANGLE = Math.PI / 4; // 45 deg italic nib

export class InkEngine {
  constructor(fabricCanvas, overlayCanvas, onMutationCommitted) {
    this.canvas = fabricCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.onMutationCommitted = onMutationCommitted;

    this.isDrawing = false;
    this.activePointerId = null;
    this.points = []; // { x, y, pressure, isHardwarePen, time }
    this.cursorWorldPos = null;
    this.upperCanvasEl = null;

    // Disappearing Blinking Laser Strokes
    this.laserTrails = [];
    this.laserAnimFrame = null;

    // Eraser state tracking
    this.eraserMutatedDuringDrag = false;

    // Multi-Click Polygon / Zigzag vertex buffer
    this.polygonVertices = [];
    this.lastPolygonClickTime = 0;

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
    if (state.activeTool === 'arrows' && state.addCurvaturePointMode) {
      return false;
    }
    return (
      state.activeTool === 'pen' ||
      state.activeTool === 'highlighter' ||
      state.activeTool === 'laser' ||
      state.activeTool === 'eraser' ||
      state.activeTool === 'arrows' ||
      state.activeTool === 'shapes' ||
      state.activeTool === 'graph'
    );
  }

  isPolygonModeActive() {
    const state = store.getState();
    return (
      !state.isSpacePanning &&
      state.activeTool === 'shapes' &&
      state.shapeCategory === '2d' &&
      state.shape2DType === 'polygon'
    );
  }

  finishActivePolygon(closeLoop = false) {
    if (this.polygonVertices.length < 2) {
      this.polygonVertices = [];
      store.emit('polygon:vertices', 0);
      this.canvas.requestRenderAll();
      return false;
    }

    const state = store.getState();
    const isAuto = state.shapeAutoContrast || state.shapeColor === 'AUTO';
    const strokeColor = isAuto
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
      : state.shapeColor;

    const shouldClose = Boolean(closeLoop && this.polygonVertices.length >= 3);
    const polyObj = buildCustomPolygonOrZigzag(
      this.polygonVertices,
      shouldClose,
      strokeColor,
      state.shapeStrokeWidth || 4,
      isAuto,
      state.fixedStrokeWidth,
      state.shapeFillMode || 'outline',
      state.shapeFillColor || '#38bdf8'
    );

    this.polygonVertices = [];
    store.emit('polygon:vertices', 0);

    if (polyObj) {
      this.canvas.add(polyObj);
      this.canvas.setActiveObject(polyObj);
      this.canvas.requestRenderAll();
      if (typeof this.onMutationCommitted === 'function') {
        this.onMutationCommitted(
          polyObj,
          shouldClose ? 'shapes:polygon' : 'shapes:zigzag'
        );
      }
      return true;
    }
    return false;
  }

  cancelActivePolygon() {
    if (this.polygonVertices.length > 0) {
      this.polygonVertices = [];
      store.emit('polygon:vertices', 0);
      this.canvas.requestRenderAll();
      return true;
    }
    return false;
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
      return Math.max(0.08, Math.min(1.0, e.pressure || 0.5));
    }
    if (typeof e.pressure === 'number' && e.pressure > 0 && e.pressure !== 0.5) {
      return Math.max(0.12, Math.min(1.0, e.pressure));
    }
    return 0.5;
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
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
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

    // Multi-click vertex placement for Polygon / Zigzag tool
    if (this.isPolygonModeActive()) {
      const now = performance.now();
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const closeThreshold = 15 / zoom;

      if (now - this.lastPolygonClickTime < 310 && this.polygonVertices.length >= 2) {
        this.lastPolygonClickTime = 0;
        this.finishActivePolygon(false);
        return;
      }
      this.lastPolygonClickTime = now;

      if (this.polygonVertices.length >= 3) {
        const firstPt = this.polygonVertices[0];
        if (Math.hypot(worldPt.x - firstPt.x, worldPt.y - firstPt.y) <= closeThreshold) {
          this.finishActivePolygon(true);
          return;
        }
      }

      this.polygonVertices.push({ x: worldPt.x, y: worldPt.y });
      store.emit('polygon:vertices', this.polygonVertices.length);
      this.canvas.requestRenderAll();
      return;
    }

    // Clicking in 'graph' mode spawns Cartesian Graph
    if (store.getState().activeTool === 'graph') {
      const st = store.getState();
      const range = st.graphDefaultRange || { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
      const graphObj = buildCartesianGraphGroup({
        ox: Math.round(worldPt.x),
        oy: Math.round(worldPt.y),
        unitPx: st.graphUnitPx || 32,
        xMin: range.xMin,
        xMax: range.xMax,
        yMin: range.yMin,
        yMax: range.yMax,
        showGrid: st.graphShowGrid,
        equations: []
      });
      this.canvas.add(graphObj);
      this.canvas.setActiveObject(graphObj);
      this.canvas.requestRenderAll();
      if (typeof this.onMutationCommitted === 'function') {
        this.onMutationCommitted(graphObj, 'graph:spawned');
      }
      return;
    }

    this.isDrawing = true;
    this.activePointerId = e.pointerId;
    this.eraserMutatedDuringDrag = false;
    this.points = [
      {
        x: worldPt.x,
        y: worldPt.y,
        pressure,
        isHardwarePen: e.pointerType === 'pen',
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
      this.applyEraserStep(worldPt, worldPt);
    }

    this.canvas.requestRenderAll();
  }

  handlePointerMove(e) {
    if (!this.isInteractiveToolActive()) return;

    const worldPt = this.clientToWorld(e.clientX, e.clientY);
    const prevCursor = this.cursorWorldPos || worldPt;
    this.cursorWorldPos = worldPt;

    if (!this.isDrawing) {
      if (e.pointerType === 'pen' && e.pressure > 0) {
        store.setState(
          { livePressure: this.extractPressure(e), pointerType: 'pen' },
          'ink:pressure'
        );
      }
      if (
        store.getState().activeTool === 'eraser' ||
        (this.isPolygonModeActive() && this.polygonVertices.length > 0)
      ) {
        this.canvas.requestRenderAll();
      }
      return;
    }

    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) {
      return;
    }

    e.preventDefault();

    const state = store.getState();

    // Shape / Arrow drag preview
    if (state.activeTool === 'shapes' || state.activeTool === 'arrows') {
      const start = this.points[0];
      let endX = worldPt.x;
      let endY = worldPt.y;
      if (e.shiftKey) {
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

    if (state.activeTool === 'eraser' && state.eraserMode !== 'lasso') {
      this.applyEraserStep(prevCursor, worldPt);
      this.canvas.requestRenderAll();
      return;
    }

    const events =
      typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0
        ? e.getCoalescedEvents()
        : [e];

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      const rawPt = this.clientToWorld(ev.clientX, ev.clientY);
      const rawPressure = this.extractPressure(ev);
      const last = this.points[this.points.length - 1];
      const dist = last ? Math.hypot(rawPt.x - last.x, rawPt.y - last.y) : 999;

      if (dist >= 1.5) {
        this.points.push({
          x: rawPt.x,
          y: rawPt.y,
          pressure: rawPressure,
          isHardwarePen: ev.pointerType === 'pen',
          time: performance.now()
        });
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
    } else if (tool === 'arrows' || tool === 'shapes') {
      this.commitShapeOrArrowToFabric(tool);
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

  getStrokePoints(rawPoints, options = {}) {
    if (!rawPoints || rawPoints.length === 0) return [];
    const { streamline = 0.52, alreadyStreamlined = false } = options;

    if (rawPoints.length === 1) {
      const p = rawPoints[0];
      return [
        {
          x: p.x,
          y: p.y,
          pressure: p.pressure ?? 0.5,
          vector: { x: 1, y: 0 },
          distance: 0,
          runningLength: 0
        }
      ];
    }

    let pts = [];
    if (alreadyStreamlined) {
      pts = rawPoints.map((p) => ({
        x: p.x,
        y: p.y,
        pressure: p.pressure ?? 0.5
      }));
    } else {
      const t = 0.22 + (1 - streamline) * 0.78;
      pts.push({
        x: rawPoints[0].x,
        y: rawPoints[0].y,
        pressure: rawPoints[0].pressure ?? 0.5
      });

      for (let i = 1; i < rawPoints.length; i += 1) {
        const prev = pts[pts.length - 1];
        const curr = rawPoints[i];
        const sx = prev.x + (curr.x - prev.x) * t;
        const sy = prev.y + (curr.y - prev.y) * t;
        const d = Math.hypot(sx - prev.x, sy - prev.y);

        if (d < 2.0 && i < rawPoints.length - 1) continue;

        let p = curr.pressure ?? 0.5;
        if (!curr.isHardwarePen && store.getState().usePressure) {
          const velocity = Math.min(1, d / 26);
          const simulatedP = 0.34 + (1 - velocity) * 0.44;
          p = prev.pressure * 0.7 + simulatedP * 0.3;
        } else {
          p = prev.pressure * 0.6 + p * 0.4;
        }

        pts.push({ x: sx, y: sy, pressure: p });
      }

      const lastRaw = rawPoints[rawPoints.length - 1];
      const lastStream = pts[pts.length - 1];
      if (Math.hypot(lastRaw.x - lastStream.x, lastRaw.y - lastStream.y) > 1.0) {
        pts.push({
          x: lastRaw.x,
          y: lastRaw.y,
          pressure: lastStream.pressure
        });
      }
    }

    let runningLength = 0;
    const strokePoints = [];
    let prevVx = 1;
    let prevVy = 0;

    for (let i = 0; i < pts.length; i += 1) {
      const curr = pts[i];
      const prev = i > 0 ? pts[i - 1] : pts[0];
      const next = i < pts.length - 1 ? pts[i + 1] : curr;

      const distance = i > 0 ? Math.hypot(curr.x - prev.x, curr.y - prev.y) : 0;
      runningLength += distance;

      let vx = next.x - prev.x;
      let vy = next.y - prev.y;
      const vLen = Math.hypot(vx, vy);
      if (vLen > 0.001) {
        vx /= vLen;
        vy /= vLen;
      } else {
        vx = prevVx;
        vy = prevVy;
      }

      if (i > 0) {
        const dot = vx * prevVx + vy * prevVy;
        if (dot < 0.2) {
          vx = prevVx * 0.65 + vx * 0.35;
          vy = prevVy * 0.65 + vy * 0.35;
          const bLen = Math.hypot(vx, vy) || 1;
          vx /= bLen;
          vy /= bLen;
        }
      }
      prevVx = vx;
      prevVy = vy;

      strokePoints.push({
        x: curr.x,
        y: curr.y,
        pressure: curr.pressure,
        vector: { x: vx, y: vy },
        distance,
        runningLength
      });
    }

    return strokePoints;
  }

  buildVariableWidthOutlineSVG(rawPoints, style, usePressure, options = {}) {
    const strokePoints = this.getStrokePoints(rawPoints, options);
    if (strokePoints.length === 0) return '';

    const baseRadius = Math.max(0.85, style.width / 2);
    const maxAllowedRadius = Math.max(1.5, baseRadius * 1.45);
    const minAllowedRadius = Math.max(0.45, baseRadius * 0.28);

    if (strokePoints.length === 1) {
      const p0 = strokePoints[0];
      const r = baseRadius;
      return [
        `M ${(p0.x - r).toFixed(2)} ${p0.y.toFixed(2)}`,
        `A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(p0.x + r).toFixed(2)} ${p0.y.toFixed(2)}`,
        `A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(p0.x - r).toFixed(2)} ${p0.y.toFixed(2)}`,
        'Z'
      ].join(' ');
    }

    const totalLength = strokePoints[strokePoints.length - 1].runningLength;
    const disableTaper = Boolean(options.disableTaper);
    const taperStartDist =
      !disableTaper && style.brushType === 'fountain'
        ? Math.min(14, totalLength * 0.14)
        : 0;
    const taperEndDist =
      !disableTaper && style.brushType === 'fountain'
        ? Math.min(16, totalLength * 0.16)
        : 0;

    const leftPts = [];
    const rightPts = [];
    const radii = [];
    let prevRadius = baseRadius;

    for (let i = 0; i < strokePoints.length; i += 1) {
      const sp = strokePoints[i];
      const p = usePressure ? sp.pressure : 0.5;
      let r = baseRadius;

      if (style.brushType === 'fountain') {
        const thinning = usePressure ? 0.42 : 0.12;
        const tStart =
          taperStartDist > 0 ? Math.min(1, sp.runningLength / taperStartDist) : 1;
        const tEnd =
          taperEndDist > 0
            ? Math.min(1, (totalLength - sp.runningLength) / taperEndDist)
            : 1;
        const taperEase = Math.min(tStart, tEnd);
        r =
          baseRadius *
          (1 - thinning + thinning * (p * 1.65)) *
          (0.45 + 0.55 * taperEase);
      } else if (style.brushType === 'calligraphy') {
        const angle = Math.atan2(sp.vector.y, sp.vector.x);
        const angleFactor = Math.abs(Math.sin(angle - CALLIGRAPHY_NIB_ANGLE));
        const nibMod = 0.35 + 1.05 * angleFactor;
        const pressureMod = usePressure ? 0.72 + p * 0.45 : 1.0;
        r = baseRadius * nibMod * pressureMod;
      }

      r = Math.max(minAllowedRadius, Math.min(maxAllowedRadius, prevRadius * 0.5 + r * 0.5));
      prevRadius = r;
      radii.push(r);

      const nx = -sp.vector.y;
      const ny = sp.vector.x;

      leftPts.push({
        x: sp.x + nx * r,
        y: sp.y + ny * r
      });
      rightPts.push({
        x: sp.x - nx * r,
        y: sp.y - ny * r
      });
    }

    const firstSp = strokePoints[0];
    const firstRadius = radii[0];
    const firstNormalAngle = Math.atan2(firstSp.vector.x, -firstSp.vector.y);

    const lastSp = strokePoints[strokePoints.length - 1];
    const lastRadius = radii[radii.length - 1];
    const lastNormalAngle = Math.atan2(lastSp.vector.x, -lastSp.vector.y);

    const ring = [...leftPts];

    for (let step = 1; step < 8; step += 1) {
      const a = lastNormalAngle - (step / 8) * Math.PI;
      ring.push({
        x: lastSp.x + Math.cos(a) * lastRadius,
        y: lastSp.y + Math.sin(a) * lastRadius
      });
    }

    for (let i = rightPts.length - 1; i >= 0; i -= 1) {
      ring.push(rightPts[i]);
    }

    for (let step = 1; step < 8; step += 1) {
      const a = firstNormalAngle + Math.PI - (step / 8) * Math.PI;
      ring.push({
        x: firstSp.x + Math.cos(a) * firstRadius,
        y: firstSp.y + Math.sin(a) * firstRadius
      });
    }

    if (ring.length < 3) return '';

    const firstMid = {
      x: (ring[0].x + ring[1].x) / 2,
      y: (ring[0].y + ring[1].y) / 2
    };
    const cmds = [`M ${firstMid.x.toFixed(2)} ${firstMid.y.toFixed(2)}`];

    for (let i = 1; i < ring.length; i += 1) {
      const curr = ring[i];
      const next = ring[(i + 1) % ring.length];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      cmds.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
    }
    cmds.push('Z');

    return cmds.join(' ');
  }

  buildCenterlineSVG(rawPoints, options = {}) {
    const pts = this.getStrokePoints(rawPoints, options);
    if (pts.length === 0) return '';
    if (pts.length === 1) {
      const p = pts[0];
      return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${(p.x + 0.5).toFixed(2)} ${p.y.toFixed(2)}`;
    }
    if (pts.length === 2) {
      return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
    }
    const cmds = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];
    for (let i = 1; i < pts.length - 1; i += 1) {
      const curr = pts[i];
      const next = pts[i + 1];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      cmds.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
    }
    const last = pts[pts.length - 1];
    cmds.push(`L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
    return cmds.join(' ');
  }

  alignFabricPathToWorldOrigin(pathObj) {
    const { fabric } = window;
    if (!pathObj || !pathObj.pathOffset) return;
    pathObj.setPositionByOrigin(
      new fabric.Point(pathObj.pathOffset.x, pathObj.pathOffset.y),
      'center',
      'center'
    );
    pathObj.setCoords();
  }

  commitBlinkingLaserStroke() {
    const state = store.getState();
    const svgPath = this.buildCenterlineSVG(this.points);
    const { fabric } = window;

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

    this.alignFabricPathToWorldOrigin(tempLaserObj);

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
      pulseDuration: 500,
      fadeDuration: 450,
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
          const cycleProgress = (elapsed / (t.pulseDuration / 1.25)) * Math.PI * 2;
          t.opacity = 0.42 + 0.58 * (0.5 + 0.5 * Math.cos(cycleProgress));
          if (t.fabricObj) {
            t.fabricObj.set('opacity', t.opacity);
          }
        } else {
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

  getWorldCenterlineForStroke(obj) {
    const { fabric } = window;
    const matrix = obj.calcTransformMatrix();
    const pathOffset = obj.pathOffset || { x: 0, y: 0 };

    if (Array.isArray(obj.centerlinePoints) && obj.centerlinePoints.length > 0) {
      return obj.centerlinePoints.map((pt) => {
        const localPt = new fabric.Point(pt.x - pathOffset.x, pt.y - pathOffset.y);
        const worldPt = fabric.util.transformPoint(localPt, matrix);
        return {
          x: worldPt.x,
          y: worldPt.y,
          pressure: pt.pressure ?? 0.5,
          isHardwarePen: true
        };
      });
    }

    if (Array.isArray(obj.path) && obj.path.length > 0) {
      const pts = [];
      for (let i = 0; i < obj.path.length; i += 1) {
        const cmd = obj.path[i];
        if (cmd[0] === 'Z' || cmd[0] === 'z') continue;
        const x = cmd[cmd.length - 2];
        const y = cmd[cmd.length - 1];
        if (typeof x === 'number' && typeof y === 'number') {
          const localPt = new fabric.Point(x - pathOffset.x, y - pathOffset.y);
          const worldPt = fabric.util.transformPoint(localPt, matrix);
          pts.push({ x: worldPt.x, y: worldPt.y, pressure: 0.5, isHardwarePen: true });
        }
      }
      return pts;
    }

    return null;
  }

  pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(px - projX, py - projY);
  }

  segmentToSegmentDistance(ax, ay, bx, by, cx, cy, dx, dy) {
    if (this.segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) {
      return 0;
    }
    return Math.min(
      this.pointToSegmentDistance(ax, ay, cx, cy, dx, dy),
      this.pointToSegmentDistance(bx, by, cx, cy, dx, dy),
      this.pointToSegmentDistance(cx, cy, ax, ay, bx, by),
      this.pointToSegmentDistance(dx, dy, ax, ay, bx, by)
    );
  }

  doesCapsuleHitObjectPrecise(x1, y1, x2, y2, radius, obj) {
    const br = obj.getBoundingRect(false, true);
    const pad = radius + (obj.baseStrokeWidth || obj.strokeWidth || 8);
    const minX = Math.min(x1, x2) - pad;
    const maxX = Math.max(x1, x2) + pad;
    const minY = Math.min(y1, y2) - pad;
    const maxY = Math.max(y1, y2) + pad;

    if (
      maxX < br.left ||
      minX > br.left + br.width ||
      maxY < br.top ||
      minY > br.top + br.height
    ) {
      return false;
    }

    const worldPts = this.getWorldCenterlineForStroke(obj);
    if (worldPts && worldPts.length > 0) {
      const halfStroke = Math.max(2, (obj.baseStrokeWidth || obj.strokeWidth || 6) / 2);
      const hitThreshold = radius + halfStroke;
      if (worldPts.length === 1) {
        return (
          this.pointToSegmentDistance(worldPts[0].x, worldPts[0].y, x1, y1, x2, y2) <=
          hitThreshold
        );
      }
      for (let i = 0; i < worldPts.length - 1; i += 1) {
        const p1 = worldPts[i];
        const p2 = worldPts[i + 1];
        if (
          this.segmentToSegmentDistance(x1, y1, x2, y2, p1.x, p1.y, p2.x, p2.y) <=
          hitThreshold
        ) {
          return true;
        }
      }
      return false;
    }

    const { fabric } = window;
    if (typeof obj.containsPoint === 'function') {
      if (
        obj.containsPoint(new fabric.Point(x2, y2), null, true) ||
        obj.containsPoint(new fabric.Point((x1 + x2) / 2, (y1 + y2) / 2), null, true)
      ) {
        return true;
      }
    }
    return false;
  }

  applyEraserStep(prevWorldPt, currWorldPt) {
    const state = store.getState();
    const mode = state.eraserMode || 'stroke';
    if (mode === 'lasso') return;

    const x1 = prevWorldPt.x;
    const y1 = prevWorldPt.y;
    const x2 = currWorldPt.x;
    const y2 = currWorldPt.y;

    if (mode === 'stroke') {
      const radius = Math.max(6, state.eraserSize / 2);
      const objects = [...this.canvas.getObjects()];
      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (!obj || obj.omniLocked || obj.disappearingInk) continue;
        if (this.doesCapsuleHitObjectPrecise(x1, y1, x2, y2, radius, obj)) {
          this.canvas.remove(obj);
          this.eraserMutatedDuringDrag = true;
          break;
        }
      }
    } else if (mode === 'split') {
      const radius = Math.max(6, state.eraserSize / 2);
      const minX = Math.min(x1, x2) - radius;
      const minY = Math.min(y1, y2) - radius;
      const maxX = Math.max(x1, x2) + radius;
      const maxY = Math.max(y1, y2) + radius;

      this.carveStrokesInRegion(
        (px, py, halfStroke) =>
          this.pointToSegmentDistance(px, py, x1, y1, x2, y2) <= radius + halfStroke,
        { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
      );
    } else if (mode === 'palm') {
      const halfW = Math.max(30, state.eraserSize * 1.15);
      const halfH = Math.max(42, state.eraserSize * 1.55);
      const minX = Math.min(x1, x2) - halfW;
      const minY = Math.min(y1, y2) - halfH;
      const maxX = Math.max(x1, x2) + halfW;
      const maxY = Math.max(y1, y2) + halfH;

      this.carveStrokesInRegion(
        (px, py, halfStroke) => {
          const clampedX = Math.max(Math.min(x1, x2), Math.min(px, Math.max(x1, x2)));
          const clampedY = Math.max(Math.min(y1, y2), Math.min(py, Math.max(y1, y2)));
          return (
            Math.abs(px - clampedX) <= halfW + halfStroke &&
            Math.abs(py - clampedY) <= halfH + halfStroke
          );
        },
        { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
      );
    }
  }

  carveStrokesInRegion(isPointInsideEraseRegion, regionBBox) {
    const objects = [...this.canvas.getObjects()];

    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || obj.omniLocked || obj.disappearingInk) continue;

      const isInkOrMarker =
        obj.omniType === 'ink' ||
        obj.omniType === 'highlighter' ||
        Array.isArray(obj.centerlinePoints);
      if (!isInkOrMarker) continue;

      const halfStroke = Math.max(2, (obj.baseStrokeWidth || obj.strokeWidth || 6) / 2);
      const br = obj.getBoundingRect(false, true);
      const strokePad = halfStroke * 2 + 8;

      if (
        regionBBox.x + regionBBox.w < br.left - strokePad ||
        regionBBox.x > br.left + br.width + strokePad ||
        regionBBox.y + regionBBox.h < br.top - strokePad ||
        regionBBox.y > br.top + br.height + strokePad
      ) {
        continue;
      }

      const worldPts = this.getWorldCenterlineForStroke(obj);
      if (!worldPts || worldPts.length === 0) continue;

      const dense = [];
      for (let k = 0; k < worldPts.length - 1; k += 1) {
        const p1 = worldPts[k];
        const p2 = worldPts[k + 1];
        const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const steps = Math.max(1, Math.ceil(d / 2.0));
        for (let s = 0; s < steps; s += 1) {
          const t = s / steps;
          dense.push({
            x: p1.x + (p2.x - p1.x) * t,
            y: p1.y + (p2.y - p1.y) * t,
            pressure:
              (p1.pressure ?? 0.5) + ((p2.pressure ?? 0.5) - (p1.pressure ?? 0.5)) * t,
            isHardwarePen: true
          });
        }
      }
      dense.push(worldPts[worldPts.length - 1]);

      let hitAny = false;
      const survivingSegments = [];
      let currentSeg = [];

      for (let k = 0; k < dense.length; k += 1) {
        const pt = dense[k];
        const erased = isPointInsideEraseRegion(pt.x, pt.y, halfStroke);
        if (erased) {
          hitAny = true;
          if (currentSeg.length >= 2) {
            survivingSegments.push(currentSeg);
          }
          currentSeg = [];
        } else {
          currentSeg.push(pt);
        }
      }
      if (currentSeg.length >= 2) {
        survivingSegments.push(currentSeg);
      }

      if (!hitAny) continue;

      const idxInCanvas = this.canvas.getObjects().indexOf(obj);
      this.canvas.remove(obj);
      this.eraserMutatedDuringDrag = true;

      const subStyle = {
        tool: obj.omniType === 'highlighter' ? 'highlighter' : 'pen',
        brushType: obj.brushType || 'fountain',
        color: obj.stroke || obj.fill || '#1e293b',
        baseStrokeColor: obj.baseStrokeColor || obj.stroke || obj.fill || '#1e293b',
        autoContrast: Boolean(obj.autoContrast),
        width: obj.baseStrokeWidth || obj.strokeWidth || 6,
        opacity: obj.opacity ?? 1,
        composite: obj.globalCompositeOperation || 'source-over'
      };

      survivingSegments.forEach((seg) => {
        const compactSeg = this.decimatePoints(seg, 2.5);
        const newFabricStroke = this.createFabricStrokeFromPoints(
          compactSeg,
          subStyle,
          true,
          { alreadyStreamlined: true, disableTaper: true }
        );
        if (newFabricStroke) {
          if (idxInCanvas >= 0) {
            this.canvas.insertAt(newFabricStroke, idxInCanvas, false);
          } else {
            this.canvas.add(newFabricStroke);
          }
        }
      });
    }
  }

  decimatePoints(pts, minDist = 2.5) {
    if (pts.length <= 3) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i += 1) {
      const last = out[out.length - 1];
      if (Math.hypot(pts[i].x - last.x, pts[i].y - last.y) >= minDist) {
        out.push(pts[i]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  finishEraserGesture() {
    const state = store.getState();
    if (state.eraserMode === 'lasso' && this.points.length >= 3) {
      const poly = this.points;
      const lassoBBox = this.computePolygonBBox(poly);
      const objects = [...this.canvas.getObjects()];

      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (!obj || obj.omniLocked || obj.disappearingInk) continue;
        if (this.doesLassoCaptureObject(poly, lassoBBox, obj)) {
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

  computePolygonBBox(poly) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }

  doesLassoCaptureObject(poly, lassoBBox, obj) {
    const br = obj.getBoundingRect(false, true);
    if (
      br.left + br.width < lassoBBox.minX ||
      br.left > lassoBBox.maxX ||
      br.top + br.height < lassoBBox.minY ||
      br.top > lassoBBox.maxY
    ) {
      return false;
    }

    const worldPts = this.getWorldCenterlineForStroke(obj);
    if (worldPts && worldPts.length > 0) {
      for (let i = 0; i < worldPts.length; i += 1) {
        if (this.isPointInPolygon(worldPts[i], poly)) {
          return true;
        }
      }
      for (let i = 0; i < worldPts.length - 1; i += 1) {
        if (this.doesSegmentIntersectPolygon(worldPts[i], worldPts[i + 1], poly)) {
          return true;
        }
      }
      return false;
    }

    const samplePts = [
      { x: br.left + br.width / 2, y: br.top + br.height / 2 },
      { x: br.left + br.width * 0.25, y: br.top + br.height * 0.25 },
      { x: br.left + br.width * 0.75, y: br.top + br.height * 0.25 },
      { x: br.left + br.width * 0.25, y: br.top + br.height * 0.75 },
      { x: br.left + br.width * 0.75, y: br.top + br.height * 0.75 }
    ];
    return samplePts.some((pt) => this.isPointInPolygon(pt, poly));
  }

  doesSegmentIntersectPolygon(a, b, poly) {
    for (let i = 0; i < poly.length; i += 1) {
      const c = poly[i];
      const d = poly[(i + 1) % poly.length];
      if (this.segmentsIntersect(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)) {
        return true;
      }
    }
    return false;
  }

  segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
    const ccw = (ax, ay, bx, by, cx, cy) =>
      (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
    return (
      ccw(x1, y1, x3, y3, x4, y4) !== ccw(x2, y2, x3, y3, x4, y4) &&
      ccw(x1, y1, x2, y2, x3, y3) !== ccw(x1, y1, x2, y2, x4, y4)
    );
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

  commitShapeOrArrowToFabric(tool) {
    if (this.points.length === 0) return;
    const state = store.getState();
    const start = this.points[0];
    const end = this.points[1] || { x: start.x + 160, y: start.y + 80 };

    let targetShapeType;
    let isAuto;
    let rawColor;
    let strokeWidth;

    if (tool === 'arrows') {
      targetShapeType = state.arrowType || 'arrow';
      isAuto = state.arrowAutoContrast || state.arrowColor === 'AUTO';
      rawColor = state.arrowColor;
      strokeWidth = state.arrowStrokeWidth || 4;
    } else {
      targetShapeType =
        state.shapeCategory === '3d'
          ? state.shape3DType || 'cube'
          : state.shape2DType || 'right-triangle';
      isAuto = state.shapeAutoContrast || state.shapeColor === 'AUTO';
      rawColor = state.shapeColor;
      strokeWidth = state.shapeStrokeWidth || 4;
    }

    const strokeColor = isAuto
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
      : rawColor;

    const shapeGroup = buildPhase3ShapeGroup(
      targetShapeType,
      start.x,
      start.y,
      end.x,
      end.y,
      strokeColor,
      strokeWidth,
      isAuto,
      state.arrowEndHeadStyle,
      state.fixedStrokeWidth,
      null,
      null,
      state.shapeFillMode || 'outline',
      state.shapeFillColor || '#38bdf8',
      {
        startHeadStyle: state.arrowStartHeadStyle || 'none',
        endHeadStyle: state.arrowEndHeadStyle || 'stealth',
        lineDashMode: state.lineDashMode || 'solid',
        curvePoints: []
      }
    );

    this.canvas.add(shapeGroup);
    this.canvas.setActiveObject(shapeGroup);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(shapeGroup, `${tool}:${targetShapeType}`);
    }
  }

  renderLiveStroke(ctx, viewportTransform) {
    const state = store.getState();

    ctx.save();
    ctx.translate(viewportTransform[4], viewportTransform[5]);
    ctx.scale(viewportTransform[0], viewportTransform[3]);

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
        const halfW = Math.max(30, state.eraserSize * 1.15);
        const halfH = Math.max(42, state.eraserSize * 1.55);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2 / viewportTransform[0];
        ctx.beginPath();
        ctx.roundRect(
          this.cursorWorldPos.x - halfW,
          this.cursorWorldPos.y - halfH,
          halfW * 2,
          halfH * 2,
          12
        );
        ctx.fill();
        ctx.stroke();
      } else {
        const r = Math.max(6, state.eraserSize / 2);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.22)';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.8 / viewportTransform[0];
        ctx.beginPath();
        ctx.arc(this.cursorWorldPos.x, this.cursorWorldPos.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (this.isPolygonModeActive() && this.polygonVertices.length > 0) {
      const zoom = viewportTransform[0] || 1;
      const pts = this.polygonVertices;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2 / zoom;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      if (this.cursorWorldPos) {
        ctx.lineTo(this.cursorWorldPos.x, this.cursorWorldPos.y);
      }
      ctx.stroke();

      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i];
        const r = (i === 0 ? 7.5 : 5) / zoom;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 && pts.length >= 3 ? '#10b981' : '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2 / zoom;
        ctx.strokeStyle = i === 0 && pts.length >= 3 ? '#ffffff' : '#2563eb';
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!this.isDrawing || this.points.length === 0) {
      ctx.restore();
      return;
    }

    if (
      (state.activeTool === 'shapes' || state.activeTool === 'arrows') &&
      this.points.length >= 2
    ) {
      const p0 = this.points[0];
      const p1 = this.points[1];
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / viewportTransform[0];
      ctx.setLineDash([6 / viewportTransform[0], 4 / viewportTransform[0]]);
      if (state.activeTool === 'shapes') {
        ctx.strokeRect(
          Math.min(p0.x, p1.x),
          Math.min(p0.y, p1.y),
          Math.abs(p1.x - p0.x),
          Math.abs(p1.y - p0.y)
        );
      }
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      if (state.activeTool === 'arrows') {
        const r = 6 / viewportTransform[0];
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (state.activeTool === 'eraser') {
      ctx.restore();
      return;
    }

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
    } else if (
      style.brushType === 'ballpoint' ||
      (!usePressure && style.brushType === 'fountain')
    ) {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    } else {
      const outlineSvg = this.buildVariableWidthOutlineSVG(this.points, style, usePressure);
      if (outlineSvg) {
        const path2d = new Path2D(outlineSvg);
        ctx.fillStyle = style.color;
        ctx.fill(path2d);
      }
    }

    ctx.restore();
  }

  createFabricStrokeFromPoints(points, style, usePressure, options = {}) {
    const { fabric } = window;
    if (!fabric || !points || points.length === 0) return null;

    const isHighlighter = style.tool === 'highlighter';
    const useOutlinePolygon =
      !isHighlighter &&
      (style.brushType === 'calligraphy' ||
        (style.brushType === 'fountain' && usePressure));

    let fabricObj;

    if (useOutlinePolygon) {
      const outlineSvg = this.buildVariableWidthOutlineSVG(
        points,
        style,
        usePressure,
        options
      );
      if (!outlineSvg) return null;
      fabricObj = new fabric.Path(outlineSvg, {
        fill: style.color,
        stroke: null,
        strokeWidth: 0,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        opacity: style.opacity,
        perPixelTargetFind: true
      });
    } else {
      const svgPath = this.buildCenterlineSVG(points, options);
      if (!svgPath) return null;
      fabricObj = new fabric.Path(svgPath, {
        fill: null,
        stroke: style.color,
        strokeWidth: style.width,
        strokeLineCap: isHighlighter ? 'square' : 'round',
        strokeLineJoin: isHighlighter ? 'bevel' : 'round',
        opacity: style.opacity,
        globalCompositeOperation: style.composite,
        perPixelTargetFind: true
      });
    }

    this.alignFabricPathToWorldOrigin(fabricObj);

    const processedPts = this.getStrokePoints(points, options);
    const cleanCenterline = processedPts.map((p) => ({
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      pressure: Number((p.pressure ?? 0.5).toFixed(3))
    }));

    stampOmniMetadata(fabricObj, {
      omniId: generateOmniId(isHighlighter ? 'hl' : 'ink'),
      omniType: isHighlighter ? 'highlighter' : 'ink',
      brushType: style.brushType,
      omniLocked: false,
      infiniteCloner: false,
      autoContrast: style.autoContrast,
      baseStrokeColor: style.baseStrokeColor,
      baseFillColor: style.baseStrokeColor,
      baseStrokeWidth: style.width,
      centerlinePoints: cleanCenterline,
      disappearingInk: false,
      createdAt: Date.now(),
      perPixelTargetFind: true
    });

    return fabricObj;
  }

  commitStrokeToFabric() {
    if (this.points.length === 0) return;
    const style = this.resolveActiveInkStyle();
    const usePressure = store.getState().usePressure;

    const fabricObj = this.createFabricStrokeFromPoints(this.points, style, usePressure);
    if (!fabricObj) return;

    this.canvas.add(fabricObj);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(fabricObj, 'ink:stroke');
    }
  }
}