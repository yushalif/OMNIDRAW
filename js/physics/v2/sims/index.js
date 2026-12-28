/**
 * OmniBoard Sim Lab v2 — sim registry (js/physics/v2/sims/index.js)
 *
 * Every sim module exports a factory so each panel gets fresh state.
 * Add one import + one entry per simulation.
 */

import { createProjectileSim } from './projectile.js?v=1.0.36';
import { createFreeFallSim } from './free-fall.js?v=1.0.36';
import { createLinearMotionSim } from './linear-motion.js?v=1.0.36';
import { createRiverCrossingSim } from './river-crossing.js?v=1.0.36';
import { createInclineSim } from './incline.js?v=1.0.36';
import { createAtwoodSim } from './atwood.js?v=1.0.36';
import { createCollisionsSim } from './collisions.js?v=1.0.36';
import { createCircularSim } from './circular.js?v=1.0.36';
import { createShmSim } from './shm.js?v=1.0.36';

export const SIM_LIBRARY = [
  {
    id: 'projectile',
    title: 'Projectile Motion',
    category: 'Kinematics',
    create: createProjectileSim
  },
  {
    id: 'free-fall',
    title: 'Free Fall',
    category: 'Kinematics',
    create: createFreeFallSim
  },
  {
    id: 'linear-motion',
    title: 'Linear Motion',
    category: 'Kinematics',
    create: createLinearMotionSim
  },
  {
    id: 'river-crossing',
    title: 'River Crossing',
    category: 'Kinematics',
    create: createRiverCrossingSim
  },
  {
    id: 'incline',
    title: 'Inclined Plane',
    category: 'Mechanics',
    create: createInclineSim
  },
  {
    id: 'atwood',
    title: 'Atwood Machine',
    category: 'Mechanics',
    create: createAtwoodSim
  },
  {
    id: 'collisions',
    title: 'Collisions (1D & 2D)',
    category: 'Momentum',
    create: createCollisionsSim
  },
  {
    id: 'circular',
    title: 'Circular Motion & Orbits',
    category: 'Fields & Orbits',
    create: createCircularSim
  },
  {
    id: 'shm',
    title: 'SHM: Spring & Pendulum',
    category: 'Oscillations',
    create: createShmSim
  }
];

export function getSimEntry(id) {
  return SIM_LIBRARY.find((entry) => entry.id === id) || null;
}

export function createSim(id) {
  const entry = getSimEntry(id);
  return entry ? entry.create() : null;
}

export default SIM_LIBRARY;
