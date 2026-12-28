/**
 * OmniBoard Physics Lab — Immutable 2D Vector Helpers (js/physics/core/vec2.js)
 * Plain {x, y} objects so every value stays serialisable for the state recorder.
 * Coordinates are metres, with +y pointing up (screen conversion happens in the renderer).
 */

export function vec(x = 0, y = 0) {
  return { x, y };
}

export function clone(v) {
  return { x: v && Number.isFinite(v.x) ? v.x : 0, y: v && Number.isFinite(v.y) ? v.y : 0 };
}

export function add(a, b) {
  return { x: (a?.x || 0) + (b?.x || 0), y: (a?.y || 0) + (b?.y || 0) };
}

export function sub(a, b) {
  return { x: (a?.x || 0) - (b?.x || 0), y: (a?.y || 0) - (b?.y || 0) };
}

export function mul(v, s) {
  return { x: (v?.x || 0) * s, y: (v?.y || 0) * s };
}

export function div(v, s) {
  return s === 0 ? { x: 0, y: 0 } : { x: (v?.x || 0) / s, y: (v?.y || 0) / s };
}

export function dot(a, b) {
  return (a?.x || 0) * (b?.x || 0) + (a?.y || 0) * (b?.y || 0);
}

export function cross(a, b) {
  return (a?.x || 0) * (b?.y || 0) - (a?.y || 0) * (b?.x || 0);
}

export function len(v) {
  return Math.hypot(v?.x || 0, v?.y || 0);
}

export function len2(v) {
  return (v?.x || 0) ** 2 + (v?.y || 0) ** 2;
}

export function normalize(v) {
  const L = len(v);
  return L > 1e-12 ? { x: v.x / L, y: v.y / L } : { x: 0, y: 0 };
}

export function rotate(v, radians) {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

export function perp(v) {
  return { x: -v.y, y: v.x };
}

export function angleOf(v) {
  return Math.atan2(v?.y || 0, v?.x || 0);
}

export function fromAngle(radians, magnitude = 1) {
  return { x: Math.cos(radians) * magnitude, y: Math.sin(radians) * magnitude };
}

export function lerpVec(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export function clampVec(v, maxLen) {
  const L = len(v);
  return L > maxLen && L > 0 ? mul(v, maxLen / L) : clone(v);
}

export const VEC_ZERO = Object.freeze({ x: 0, y: 0 });
