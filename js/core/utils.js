/**
 * OmniBoard PWA — Shared Core Utilities (js/core/utils.js)
 * 
 * Provides unified, highly optimized, non-duplicative helper functions for:
 * 1. Viewport & Coordinate Transforms (clientToWorld, worldToClient, getViewportCenterWorld, worldRectToScreen)
 * 2. 2D Math & Geometry (dist, clamp, lerp, gcd, lcm, segmentsIntersect, isPointInPolygon, segmentIntersectsPolygon)
 * 3. Color Transformation (hexToRgba)
 * 4. Binary Data Conversions (arrayBufferToBase64, base64ToArrayBuffer, base64ToUint8Array)
 * 5. Dynamic Script Loading with in-flight Promise caching & deduplication (loadScript, loadScriptsSequential)
 */

// ==========================================
// 1. Viewport & Coordinate Transformations
// ==========================================

/**
 * Converts DOM viewport pointer coordinates (clientX, clientY) to canvas world space.
 * @param {fabric.Canvas|Object} canvas
 * @param {number} clientX
 * @param {number} clientY
 * @returns {{ x: number, y: number }}
 */
export function clientToWorld(canvas, clientX, clientY) {
  if (!canvas) return { x: clientX || 0, y: clientY || 0 };
  const el = canvas.upperCanvasEl || canvas.lowerCanvasEl || (canvas.getElement && canvas.getElement());
  const rect = el?.getBoundingClientRect?.() || { left: 0, top: 0 };
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
  const zoom = vpt[0] || (canvas.getZoom ? canvas.getZoom() : 1) || 1;
  return {
    x: (clientX - rect.left - (vpt[4] || 0)) / zoom,
    y: (clientY - rect.top - (vpt[5] || 0)) / zoom
  };
}

/**
 * Converts canvas world coordinates (wx, wy) to DOM client viewport coordinates.
 * @param {fabric.Canvas|Object} canvas
 * @param {number} wx
 * @param {number} wy
 * @returns {{ x: number, y: number }}
 */
export function worldToClient(canvas, wx, wy) {
  if (!canvas) return { x: wx || 0, y: wy || 0 };
  const el = canvas.upperCanvasEl || canvas.lowerCanvasEl || (canvas.getElement && canvas.getElement());
  const rect = el?.getBoundingClientRect?.() || { left: 0, top: 0 };
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
  const zoom = vpt[0] || (canvas.getZoom ? canvas.getZoom() : 1) || 1;
  return {
    x: rect.left + (wx * zoom + (vpt[4] || 0)),
    y: rect.top + (wy * zoom + (vpt[5] || 0))
  };
}

/**
 * Calculates the exact center of the visible canvas viewport in world coordinates.
 * Ideal for stamping imported items, shapes, formulas, and 3D viewers.
 * @param {fabric.Canvas|Object} canvas
 * @returns {{ x: number, y: number }}
 */
export function getViewportCenterWorld(canvas) {
  if (!canvas) return { x: 0, y: 0 };
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
  const zoom = vpt[0] || (canvas.getZoom ? canvas.getZoom() : 1) || 1;
  const width = canvas.getWidth ? canvas.getWidth() : (canvas.width || 1920);
  const height = canvas.getHeight ? canvas.getHeight() : (canvas.height || 1080);
  return {
    x: (width / 2 - (vpt[4] || 0)) / zoom,
    y: (height / 2 - (vpt[5] || 0)) / zoom
  };
}

/**
 * Transforms a world bounding rectangle to screen/DOM pixel coordinates.
 * Used for aligning floating HTML overlay cards (e.g. 3D viewers, video embeds, camera cards).
 * @param {fabric.Canvas|Object} canvas
 * @param {number} left
 * @param {number} top
 * @param {number} width
 * @param {number} height
 * @returns {{ left: number, top: number, width: number, height: number }}
 */
export function worldRectToScreen(canvas, left, top, width, height) {
  if (!canvas) return { left, top, width, height };
  const el = canvas.upperCanvasEl || canvas.lowerCanvasEl || (canvas.getElement && canvas.getElement());
  const rect = el?.getBoundingClientRect?.() || { left: 0, top: 0 };
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
  const zoom = vpt[0] || (canvas.getZoom ? canvas.getZoom() : 1) || 1;
  return {
    left: rect.left + (left * zoom + (vpt[4] || 0)),
    top: rect.top + (top * zoom + (vpt[5] || 0)),
    width: Math.round(width * zoom),
    height: Math.round(height * zoom)
  };
}

// ==========================================
// 2. 2D Math & Geometry
// ==========================================

/**
 * Calculates Euclidean distance between two points.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {number}
 */
export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

/**
 * Clamps a number between min and max bounds.
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

/**
 * Linear interpolation between a and b by factor t.
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Greatest common divisor using the Euclidean algorithm.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Least common multiple.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function lcm(a, b) {
  if (!a || !b) return 0;
  return Math.abs(Math.round(a * b)) / gcd(a, b);
}

/**
 * Counter-clockwise orientation test for three 2D points.
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @param {number} cx
 * @param {number} cy
 * @returns {boolean}
 */
function ccw(ax, ay, bx, by, cx, cy) {
  return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
}

/**
 * Tests whether line segment (x1, y1)-(x2, y2) intersects segment (x3, y3)-(x4, y4).
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} x3
 * @param {number} y3
 * @param {number} x4
 * @param {number} y4
 * @returns {boolean}
 */
export function segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
  return (
    ccw(x1, y1, x3, y3, x4, y4) !== ccw(x2, y2, x3, y3, x4, y4) &&
    ccw(x1, y1, x2, y2, x3, y3) !== ccw(x1, y1, x2, y2, x4, y4)
  );
}

/**
 * Tests whether a 2D point is inside a polygon using ray casting.
 * @param {{ x: number, y: number }} pt
 * @param {Array<{ x: number, y: number }>} polygon
 * @returns {boolean}
 */
export function isPointInPolygon(pt, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Tests whether a line segment (ax, ay)-(bx, by) intersects any boundary edge of a polygon.
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @param {Array<{ x: number, y: number }>} polygon
 * @returns {boolean}
 */
export function segmentIntersectsPolygon(ax, ay, bx, by, polygon) {
  if (!polygon || polygon.length < 2) return false;
  for (let i = 0; i < polygon.length; i += 1) {
    const c = polygon[i];
    const d = polygon[(i + 1) % polygon.length];
    if (segmentsIntersect(ax, ay, bx, by, c.x, c.y, d.x, d.y)) {
      return true;
    }
  }
  return false;
}

// ==========================================
// 3. Color Transformation
// ==========================================

/**
 * Converts a hex color string (#RGB, #RRGGBB) to rgba(r, g, b, alpha).
 * @param {string} hex
 * @param {number} [alpha=1]
 * @param {string} [fallback='rgba(99, 102, 241, 1)']
 * @returns {string}
 */
export function hexToRgba(hex, alpha = 1, fallback = 'rgba(99, 102, 241, 1)') {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return fallback;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ==========================================
// 4. Binary Data Conversions
// ==========================================

/**
 * Safely converts an ArrayBuffer to a Base64 string in chunks to prevent call-stack overflow.
 * @param {ArrayBuffer} buffer
 * @returns {string}
 */
export function arrayBufferToBase64(buffer) {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000; // 32KB chunks
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Converts a Base64 string to an ArrayBuffer.
 * @param {string} base64
 * @returns {ArrayBuffer}
 */
export function base64ToArrayBuffer(base64) {
  if (!base64) return new ArrayBuffer(0);
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Converts a Base64 string to a Uint8Array.
 * @param {string} base64
 * @returns {Uint8Array}
 */
export function base64ToUint8Array(base64) {
  if (!base64) return new Uint8Array(0);
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ==========================================
// 5. Dynamic Script Loading & Deduplication
// ==========================================

const scriptPromiseCache = new Map();

/**
 * Dynamically loads an external script URL with in-flight Promise caching and deduplication.
 * Prevents race conditions when multiple modules request the same CDN script simultaneously.
 * @param {string} src - Script source URL
 * @param {Object} [options]
 * @param {string} [options.id] - Optional DOM script ID
 * @param {boolean} [options.async=true] - async attribute
 * @param {string} [options.crossOrigin='anonymous'] - crossOrigin attribute
 * @returns {Promise<boolean>}
 */
export function loadScript(src, { id = null, async = true, crossOrigin = 'anonymous' } = {}) {
  if (!src) return Promise.resolve(false);

  // 1. Check in-memory Promise cache
  if (scriptPromiseCache.has(src)) {
    return scriptPromiseCache.get(src);
  }

  // 2. Check DOM for pre-existing script tag
  const existingBySrc = document.querySelector(`script[src="${src}"]`);
  const existingById = id ? document.getElementById(id) : null;
  const existing = existingBySrc || existingById;

  if (existing) {
    if (existing.getAttribute('data-loaded') === 'true') {
      const p = Promise.resolve(true);
      scriptPromiseCache.set(src, p);
      return p;
    }
    // Existing script element is still in flight: attach event listeners
    const p = new Promise((resolve) => {
      existing.addEventListener('load', () => {
        existing.setAttribute('data-loaded', 'true');
        resolve(true);
      }, { once: true });
      existing.addEventListener('error', () => {
        scriptPromiseCache.delete(src);
        resolve(false);
      }, { once: true });
    });
    scriptPromiseCache.set(src, p);
    return p;
  }

  // 3. Create and append new script element
  const p = new Promise((resolve) => {
    const s = document.createElement('script');
    if (id) s.id = id;
    s.src = src;
    s.async = async;
    if (crossOrigin) s.crossOrigin = crossOrigin;

    s.onload = () => {
      s.setAttribute('data-loaded', 'true');
      resolve(true);
    };
    s.onerror = (err) => {
      console.warn(`[loadScript] Failed to load "${src}":`, err);
      scriptPromiseCache.delete(src);
      resolve(false);
    };

    document.head.appendChild(s);
  });

  scriptPromiseCache.set(src, p);
  return p;
}

/**
 * Sequentially loads a list of external script URLs, ensuring each completes before the next begins.
 * @param {Array<string|{ src: string, id?: string }>} urls
 * @returns {Promise<boolean>}
 */
export async function loadScriptsSequential(urls) {
  for (const item of urls) {
    const src = typeof item === 'string' ? item : item.src;
    const opts = typeof item === 'string' ? { async: false } : { async: false, ...item };
    const ok = await loadScript(src, opts);
    if (!ok) {
      console.warn(`[loadScriptsSequential] Failed to load script in sequence: ${src}`);
      return false;
    }
  }
  return true;
}
