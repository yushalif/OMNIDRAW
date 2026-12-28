/**
 * OmniBoard Physics Lab — Preset Registry (js/physics/presets/index.js)
 *
 * Adding a new classroom motion requires one module + one entry here.
 * Each entry exposes: metadata for the picker, a factory, and an optional dependency loader.
 */

import { loadScriptsSequential } from '../../core/utils.js';
import { WavesSim } from './waves.js?v=1.0.37';
import { ChargedSim } from './charged.js?v=1.0.37';
import { PushPullSim } from './push-pull.js?v=1.0.37';
import { ElectricFieldSim } from './electric-fields.js?v=1.0.37';
import { GasParticlesSim } from './gas-particles.js?v=1.0.37';
import { ThermodynamicsSim } from './thermodynamics.js?v=1.0.37';
import { CircuitSim } from './circuits.js?v=1.0.37';
import { MagneticFieldSim } from './magnetic-effects.js?v=1.0.37';
import { SoundEchoSim } from './sound-echo.js?v=1.0.37';
import { NuclearRadiationSim } from './nuclear-radiation.js?v=1.0.37';
import { SemiconductorSim } from './semiconductor.js?v=1.0.37';
import { PulleySystemSim } from './pulley-systems.js?v=1.0.37';
import { PascalHydraulicsSim } from './pascal-hydraulics.js?v=1.0.37';
import { BuoyancySim } from './buoyancy.js?v=1.0.37';
import { GeometricOpticsSim } from './geometric-optics.js?v=1.0.37';
import { YoungDoubleSlitSim } from './young-double-slit.js?v=1.0.37';
import { TotalInternalReflectionSim } from './total-internal-reflection.js?v=1.0.37';
import { RollingBodiesSim } from './rolling-bodies.js?v=1.0.37';
import { LeverSim } from './lever.js?v=1.0.37';
import { ConicalPendulumSim } from './conical-pendulum.js?v=1.0.37';
import { StandingWavesSim } from './standing-waves.js?v=1.0.37';
import { DopplerSim } from './doppler.js?v=1.0.37';
import { RcCircuitSim } from './rc-circuit.js?v=1.0.37';
import { InductionSim } from './induction.js?v=1.0.37';
import { PhotoelectricSim } from './photoelectric.js?v=1.0.37';
import { PrismSim } from './prism.js?v=1.0.37';
import { KeplerSim } from './kepler.js?v=1.0.37';
import { VenturiSim } from './venturi.js?v=1.0.37';
import { BankedCurveSim } from './banked-curve.js?v=1.0.37';
import { RadioactiveDecaySim } from './radioactive-decay.js?v=1.0.37';

const SVG = (body) =>
  `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const PRESET_REGISTRY = [
  {
    id: 'waves',
    name: 'Waves & Superposition',
    category: 'Waves',
    icon: SVG('<path d="M2 9c3-4 5 4 8 0s5 4 8 0 3 2 4 1"/><path d="M2 16c3-4 5 4 8 0s5 4 8 0 3 2 4 1"/>'),
    create: () => new WavesSim()
  },
  {
    id: 'push-pull',
    name: 'Push vs. Pull Forces',
    category: 'Mechanics',
    icon: SVG('<circle cx="12" cy="12" r="3.4"/><path d="M12 2v6M12 22v-6M2 12h6M22 12h-6"/><path d="m14 10 3-3"/>'),
    create: () => new PushPullSim()
  },
  {
    id: 'electric-fields',
    name: 'Electric Field & Coulomb Force',
    category: 'Electricity',
    icon: SVG('<circle cx="9" cy="12" r="3"/><circle cx="18" cy="12" r="2"/><path d="M9 12h6"/><path d="m12 9 2 3-2 3"/><path d="M3 6h.01M3 18h.01M21 6h.01M21 18h.01"/>'),
    create: () => new ElectricFieldSim()
  },
  {
    id: 'gas-particles',
    name: 'Gas Particles & Pressure',
    category: 'Thermal',
    icon: SVG('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.2"/><circle cx="15" cy="7" r="1.2"/><circle cx="10" cy="14" r="1.2"/><circle cx="17" cy="15" r="1.2"/><circle cx="6" cy="17" r="1.2"/>'),
    create: () => new GasParticlesSim()
  },
  {
    id: 'thermodynamics',
    name: 'Thermodynamics: Piston & Heat',
    category: 'Thermal',
    icon: SVG('<path d="M5 21V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v15"/><path d="M5 17h14"/><path d="M12 17V4"/><path d="M9 21h6"/>'),
    create: () => new ThermodynamicsSim()
  },
  {
    id: 'circuits',
    name: 'Electric Circuits: Series & Parallel',
    category: 'Electricity',
    icon: SVG('<path d="M3 7h4l2-3 3 6 3-6 2 3h4"/><path d="M3 17h18"/><path d="M6 7v10M18 7v10"/>'),
    create: () => new CircuitSim()
  },
  {
    id: 'magnetic-effects',
    name: 'Magnetic Field & Compass',
    category: 'Electricity',
    icon: SVG('<path d="M4 12h16"/><path d="M7 8v8M17 8v8"/><circle cx="12" cy="12" r="2.4"/><path d="m9 5 3 2 3-2M9 19l3-2 3 2"/>'),
    create: () => new MagneticFieldSim()
  },
  {
    id: 'sound-echo',
    name: 'Sound, Echo & Media',
    category: 'Waves',
    icon: SVG('<path d="M4 14 8 10 12 16 16 10 20 14"/><path d="M3 18h18"/><path d="M8 7c2-2 5 2 8 0"/>'),
    create: () => new SoundEchoSim()
  },
  {
    id: 'nuclear-radiation',
    name: 'Nuclear Radiation: α, β, γ',
    category: 'Modern Physics',
    icon: SVG('<circle cx="12" cy="12" r="2"/><path d="M12 10 7 3M14 13l7 4M10 13l-7 4"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 4"/>'),
    create: () => new NuclearRadiationSim()
  },
  {
    id: 'semiconductor',
    name: 'Semiconductors: p-n Junction',
    category: 'Modern Physics',
    icon: SVG('<path d="M3 8h18v8H3z"/><path d="M12 4v16"/><path d="M8 12h2M14 12h2"/><path d="m10 10 2 2-2 2M14 10l-2 2 2 2"/>'),
    create: () => new SemiconductorSim()
  },
  {
    id: 'pulley-systems',
    name: 'Pulley Systems: Block & Tackle',
    category: 'Mechanics',
    icon: SVG('<path d="M3 5h18"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="7" r="2"/><circle cx="7" cy="15" r="2"/><circle cx="17" cy="15" r="2"/><path d="M7 9v4M17 9v4M7 17v3M17 17v3M19 7h2v11"/>'),
    create: () => new PulleySystemSim()
  },
  {
    id: 'pascal-hydraulics',
    name: "Pascal's Law: Hydraulic Press",
    category: 'Fluids',
    icon: SVG('<path d="M3 20h18"/><path d="M5 6h4v14H5zM15 12h4v8h-4z"/><path d="M5 20h10v-6h4"/><path d="M7 2v4M7 2l-2 2M7 2l2 2"/>'),
    create: () => new PascalHydraulicsSim()
  },
  {
    id: 'buoyancy',
    name: "Buoyancy & Archimedes' Principle",
    category: 'Fluids',
    icon: SVG('<path d="M3 9c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M3 20h18"/><rect x="8" y="11" width="8" height="7"/><path d="M12 15v4M12 15l-1.5 1.5M12 15l1.5 1.5"/>'),
    create: () => new BuoyancySim()
  },
  {
    id: 'geometric-optics',
    name: 'Geometric Optics: Lenses & Mirrors',
    category: 'Optics',
    icon: SVG('<path d="M9 3c4 3 4 15 0 18"/><path d="M15 3c-4 3-4 15 0 18"/><path d="M2 12h7M15 12h7"/><path d="m17 10 2 2-2 2"/>'),
    create: () => new GeometricOpticsSim()
  },
  {
    id: 'young-double-slit',
    name: "Young's Double Slit",
    category: 'Optics',
    icon: SVG('<path d="M3 3v7M3 14v7M9 3v18"/><path d="M3 10h18M3 14h16" stroke-dasharray="2 3"/><path d="M20 5v14"/>'),
    create: () => new YoungDoubleSlitSim()
  },
  {
    id: 'total-internal-reflection',
    name: 'Total Internal Reflection',
    category: 'Optics',
    icon: SVG('<path d="M2 12h20"/><path d="m6 21 7-9"/><path d="m13 12 6 9"/><path d="m13 12 6-8"/><path d="m17 5 2-1-1 2"/>'),
    create: () => new TotalInternalReflectionSim()
  },
  {
    id: 'charged',
    name: 'Charged Particle in E & B',
    category: 'Fields & Orbits',
    icon: SVG('<circle cx="12" cy="12" r="3"/><path d="M12 5V2M12 22v-3M5 12H2M22 12h-3"/><path d="m6 6 2 2M18 18l-2-2M18 6l-2 2M6 18l2-2"/>'),
    create: () => new ChargedSim()
  },
  {
    id: 'rolling-bodies',
    name: 'Rolling Bodies Race',
    category: 'Mechanics',
    icon: SVG('<path d="M3 20 21 4v16z"/><circle cx="10" cy="14" r="2"/><circle cx="15" cy="10" r="1.4"/><circle cx="7" cy="17" r="1.1"/>'),
    create: () => new RollingBodiesSim()
  },
  {
    id: 'lever',
    name: 'Lever & Torque Balance',
    category: 'Mechanics',
    icon: SVG('<path d="M3 12h18"/><path d="m12 12-4 8h8z"/><rect x="4" y="7" width="4" height="4"/><rect x="16" y="7" width="4" height="4"/>'),
    create: () => new LeverSim()
  },
  {
    id: 'conical-pendulum',
    name: 'Conical Pendulum',
    category: 'Mechanics',
    icon: SVG('<path d="M4 4h16"/><path d="m12 4 5 12"/><ellipse cx="17" cy="16" rx="4" ry="1.8"/><circle cx="17" cy="16" r="1.2"/>'),
    create: () => new ConicalPendulumSim()
  },
  {
    id: 'banked-curve',
    name: 'Banked Curve',
    category: 'Mechanics',
    icon: SVG('<path d="M2 20 22 7v13z"/><rect x="10" y="9" width="5" height="3" transform="rotate(-30 12.5 10.5)"/><path d="M12 6v2"/>'),
    create: () => new BankedCurveSim()
  },
  {
    id: 'standing-waves',
    name: 'Standing Waves on a String',
    category: 'Waves',
    icon: SVG('<path d="M4 4v16M20 4v16"/><path d="M4 12c4-6 8 6 12 0s4 0 4 0"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>'),
    create: () => new StandingWavesSim()
  },
  {
    id: 'doppler',
    name: 'Doppler Effect',
    category: 'Waves',
    icon: SVG('<circle cx="7" cy="12" r="2"/><path d="M11 7a7 7 0 0 1 0 10"/><path d="M14 5a10 10 0 0 1 0 14"/><path d="M18 3a13 13 0 0 1 0 18"/>'),
    create: () => new DopplerSim()
  },
  {
    id: 'rc-circuit',
    name: 'RC Circuit: Charge & Discharge',
    category: 'Electricity',
    icon: SVG('<path d="M3 6h18v12H3z"/><path d="M8 6v12M8 9h3M8 12h3M8 15h3"/><path d="M16 8v8M14 10v4M18 10v4"/>'),
    create: () => new RcCircuitSim()
  },
  {
    id: 'induction',
    name: 'Electromagnetic Induction',
    category: 'Electricity',
    icon: SVG('<rect x="8" y="2" width="4" height="7" rx="1"/><path d="M9 9h2v4h-2z"/><ellipse cx="13" cy="16" rx="6" ry="2.4"/><ellipse cx="13" cy="19" rx="6" ry="2.4"/><path d="M20 14v6"/>'),
    create: () => new InductionSim()
  },
  {
    id: 'photoelectric',
    name: 'Photoelectric Effect',
    category: 'Quantum',
    icon: SVG('<path d="M3 6h18"/><path d="M6 6v12"/><path d="M18 6v12"/><path d="m8 11 5 4"/><path d="m13 15 3 1-1-3"/><circle cx="9" cy="16" r="1"/><circle cx="12" cy="18" r="1"/>'),
    create: () => new PhotoelectricSim()
  },
  {
    id: 'prism',
    name: 'Prism & Dispersion',
    category: 'Optics',
    icon: SVG('<path d="M12 3 3 21h18z"/><path d="M2 11h8"/><path d="m10 12 5 2"/><path d="m11 14 5 4"/><path d="m11 15 4 5"/>'),
    create: () => new PrismSim()
  },
  {
    id: 'kepler',
    name: 'Kepler Orbits & Equal Areas',
    category: 'Astronomy',
    icon: SVG('<ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-18 12 12)"/><circle cx="5" cy="14" r="1.6"/><circle cx="18" cy="9" r="1.6"/><path d="M5 14h3v-2"/>'),
    create: () => new KeplerSim()
  },
  {
    id: 'venturi',
    name: 'Venturi / Bernoulli Pipe',
    category: 'Fluids',
    icon: SVG('<path d="M2 6h6l3 5h2l3-5h6v12h-6l-3-5h-2l-3 5H2z"/><path d="M3 12h5M16 12h5"/>'),
    create: () => new VenturiSim()
  },
  {
    id: 'radioactive-decay',
    name: 'Half-Life & Radioactive Decay',
    category: 'Modern Physics',
    icon: SVG('<circle cx="7" cy="7" r="1.4"/><circle cx="12" cy="7" r="1.4"/><circle cx="17" cy="7" r="1.4"/><circle cx="7" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="17" cy="12" r="1.4"/><path d="M7 17h.01M12 17h.01M17 17h.01"/><path d="M4 21c6-1 10-5 11-11"/>'),
    create: () => new RadioactiveDecaySim()
  }
];

const BY_ID = new Map(PRESET_REGISTRY.map((entry) => [entry.id, entry]));

export function getPreset(id) {
  return BY_ID.get(id) || null;
}

export function getDefaultPresetId() {
  // The merged lab's default comes from js/physics/lab-registry.js (the first
  // v2 sim). This legacy helper only needs to point at a surviving preset.
  return PRESET_REGISTRY[0]?.id || null;
}

/** Loads Matter.js from the repo's vendored copy the first time a physics preset needs it. */
export async function ensurePresetDependencies(entry) {
  if (!entry || !entry.requiresMatter) return true;
  if (window.Matter) return true;
  const url = new URL('../../../vendor/matter.min.js', import.meta.url).href;
  const ok = await loadScriptsSequential([{ src: url, async: false }]);
  if (!ok || !window.Matter) {
    throw new Error('Matter.js could not be loaded from vendor/matter.min.js');
  }
  return true;
}

export default PRESET_REGISTRY;
