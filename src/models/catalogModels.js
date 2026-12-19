import { RAILING_MODELS } from './categories/railings.js';
import { CONCRETE_BARRIER_MODELS } from './categories/concreteBarriers.js';
import { BEAM_BARRIER_MODELS } from './categories/beamBarriers.js';
import { BOLLARD_MODELS } from './categories/bollards.js';
import { DRAW_PIT_MODELS } from './categories/drawPits.js';
import { TRAFFIC_SIGN_MODELS } from './categories/trafficSigns.js';
import { STREETSCAPE_ASSEMBLY_MODELS } from './categories/streetscapeAssembly.js';

export const HYD_MODELS = [
  ...RAILING_MODELS,
  ...CONCRETE_BARRIER_MODELS,
  ...BEAM_BARRIER_MODELS,
  ...BOLLARD_MODELS,
  ...DRAW_PIT_MODELS,
  ...TRAFFIC_SIGN_MODELS,
  ...STREETSCAPE_ASSEMBLY_MODELS,
];

export {
  RAILING_MODELS,
  CONCRETE_BARRIER_MODELS,
  BEAM_BARRIER_MODELS,
  BOLLARD_MODELS,
  DRAW_PIT_MODELS,
  TRAFFIC_SIGN_MODELS,
  STREETSCAPE_ASSEMBLY_MODELS,
};
