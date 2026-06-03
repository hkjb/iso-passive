export * from './resources';
export * from './morale';
export * from './reputation';

import { createResources, type Resources } from './resources';
import { createMorale, type MoraleState } from './morale';
import { createReputation, type ReputationState } from './reputation';

export interface SimulationState {
  resources: Resources;
  morale: MoraleState;
  reputation: ReputationState;
}

export function createSimulation(): SimulationState {
  return {
    resources: createResources(),
    morale: createMorale(),
    reputation: createReputation(),
  };
}
