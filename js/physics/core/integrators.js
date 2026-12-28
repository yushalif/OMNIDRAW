/**
 * OmniBoard Physics Lab — Fixed-Step Numerical Integrators (js/physics/core/integrators.js)
 *
 * The engine always advances in whole 1/60 s steps. Presets pick the integrator:
 *   • RK4 for differential equations (drag, Lorentz force, damped/driven oscillators)
 *   • semi-implicit Euler for cheap, stable direct kinematics
 *
 * `derive(t, state)` receives an array of numbers and must return an equally sized array.
 */

export const FIXED_DT = 1 / 60;
export const MAX_SUBSTEPS = 8;

function scaleAdd(base, d, h) {
  const out = new Array(base.length);
  for (let i = 0; i < base.length; i += 1) out[i] = base[i] + d[i] * h;
  return out;
}

/**
 * Classic 4th-order Runge–Kutta step.
 * @param {number[]} state
 * @param {number} t seconds
 * @param {number} dt step (seconds)
 * @param {(t:number, s:number[])=>number[]} derive
 * @returns {number[]}
 */
export function rk4Step(state, t, dt, derive) {
  const k1 = derive(t, state);
  const s2 = scaleAdd(state, k1, dt / 2);
  const k2 = derive(t + dt / 2, s2);
  const s3 = scaleAdd(state, k2, dt / 2);
  const k3 = derive(t + dt / 2, s3);
  const s4 = scaleAdd(state, k3, dt);
  const k4 = derive(t + dt, s4);

  const out = new Array(state.length);
  for (let i = 0; i < state.length; i += 1) {
    out[i] = state[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return out;
}

/** Semi-implicit (symplectic) Euler: v += a·dt then x += v·dt. Stable for springs. */
export function semiImplicitStep(state, dt, derive) {
  const d = derive(0, state);
  const out = new Array(state.length);
  for (let i = 0; i < state.length; i += 2) {
    const v = state[i + 1] + d[i + 1] * dt;
    out[i] = state[i] + v * dt;
    out[i + 1] = v;
  }
  return out;
}

/**
 * Advances one fixed step using `substeps` internal RK4 sub-steps.
 * Useful for stiff drag or high-frequency driving forces.
 */
export function rk4Substepped(state, t, dt, derive, substeps = 1) {
  const n = Math.max(1, Math.min(MAX_SUBSTEPS, substeps));
  const h = dt / n;
  let s = state;
  let time = t;
  for (let i = 0; i < n; i += 1) {
    s = rk4Step(s, time, h, derive);
    time += h;
  }
  return s;
}

/**
 * Deterministic exponential decay helper for quadratic drag when using Euler.
 * (Presets generally prefer RK4; this is a fallback used by the Matter bridge.)
 */
export function dampedVelocity(v, damping, dt) {
  return v * Math.exp(-damping * dt);
}
