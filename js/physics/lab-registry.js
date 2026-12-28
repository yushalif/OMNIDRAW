/**
 * OmniBoard Physics Lab — unified preset registry (js/physics/lab-registry.js)
 *
 * One list for the single Physics Motion Lab panel:
 *  - the rebuilt v2 simulations (120 Hz fixed step) come first and replace the
 *    older presets for the same simulation;
 *  - legacy presets remain only for simulations that have no v2 replacement.
 */

import { PRESET_REGISTRY, ensurePresetDependencies } from './presets/index.js?v=1.0.37';
import { SIM_LIBRARY } from './v2/sims/index.js?v=1.0.36';

export const V2_ENTRIES = SIM_LIBRARY.map((entry) => ({
  id: entry.id,
  name: entry.title,
  category: entry.category,
  v2: true,
  create: entry.create
}));

export const LEGACY_ENTRIES = PRESET_REGISTRY.map((entry) => ({
  ...entry,
  v2: false
}));

export const LAB_REGISTRY = [...V2_ENTRIES, ...LEGACY_ENTRIES];

const BY_ID = new Map(LAB_REGISTRY.map((entry) => [entry.id, entry]));

export function getLabEntry(id) {
  return BY_ID.get(id) || null;
}

export function getDefaultLabId() {
  return V2_ENTRIES[0]?.id || LEGACY_ENTRIES[0]?.id || 'projectile';
}

export { ensurePresetDependencies };

export default LAB_REGISTRY;
