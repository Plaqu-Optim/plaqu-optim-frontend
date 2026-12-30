import type { ScenarioRequest } from '../../types/optimization';

/**
 * Repères chiffrés du plan imposé O → A → B → C → O documentés dans docs/architecture.md.
 * Ce repère sert UNIQUEMENT à vérifier un résultat retourné par le moteur :
 * il ne doit jamais être présenté comme une sortie calculée.
 */
export const REFERENCE_PLAN_BENCHMARK = {
  label: 'Plan imposé de référence O → A → B → C → O',
  route: ['O', 'A', 'B', 'C', 'O'],
  vehicleCapacity: 4,
  operations: [
    { hospital: 'A', description: 'Collecter 4 unités de X pour B', loadTrace: '0 → 4' },
    { hospital: 'B', description: 'Livrer 4 unités de X puis collecter 3 unités de Y pour C', loadTrace: '4 → 0 → 3' },
    { hospital: 'C', description: 'Livrer 3 unités de Y', loadTrace: '3 → 0' },
  ],
  totalDistanceKm: 20,
  travelCost: 20,
  shortagePenalty: 0,
  expirationPenalty: 2,
  totalCost: 22,
  withoutSharingCost: 80,
} as const;

/**
 * Gabarit JSON provisoire pour le scénario A-B-C.
 * IMPORTANT : le contrat détaillé (B2) et l'exemple officiel dans
 * plaqu-optim-backend/examples/ ne sont pas encore publiés.
 * Les valeurs ci-dessous constituent un gabarit éditable à aligner sur B2.
 */
export const PROVISIONAL_ABC_SCENARIO_TEMPLATE: ScenarioRequest = {
  date: '2026-01-15',
  depot: 'O',
  hospitals: ['A', 'B', 'C'],
  vehicleCapacity: 4,
  lots: [
    { id: 'lot-A-X', hospital: 'A', category: 'X', quantity: 4, expiresInDays: 2 },
    { id: 'lot-B-Y', hospital: 'B', category: 'Y', quantity: 3, expiresInDays: 1 },
  ],
  demands: [
    { hospital: 'B', category: 'X', quantity: 4 },
    { hospital: 'C', category: 'Y', quantity: 3 },
  ],
  distances: {
    O: { O: 0, A: 5, B: 7, C: 5 },
    A: { O: 5, A: 0, B: 5, C: 7 },
    B: { O: 7, A: 5, B: 0, C: 5 },
    C: { O: 5, A: 7, B: 5, C: 0 },
  },
  costParameters: {
    distanceCostPerKm: 1,
    shortagePenaltyPerUnit: 10,
    expirationPenaltyPerUnit: 1,
  },
  searchParameters: {
    maxIterations: 100,
  },
};

/**
 * Gabarit JSON provisoire pour tester un scénario où la demande est
 * seulement partiellement satisfaite (capacité insuffisante / déficit résiduel).
 */
export const PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE: ScenarioRequest = {
  date: '2026-01-15',
  depot: 'O',
  hospitals: ['A', 'B', 'C'],
  vehicleCapacity: 2,
  lots: [
    { id: 'lot-A-X', hospital: 'A', category: 'X', quantity: 2, expiresInDays: 2 },
  ],
  demands: [
    { hospital: 'B', category: 'X', quantity: 5 },
    { hospital: 'C', category: 'Y', quantity: 3 },
  ],
  distances: {
    O: { O: 0, A: 5, B: 7, C: 5 },
    A: { O: 5, A: 0, B: 5, C: 7 },
    B: { O: 7, A: 5, B: 0, C: 5 },
    C: { O: 5, A: 7, B: 5, C: 0 },
  },
  costParameters: {
    distanceCostPerKm: 1,
    shortagePenaltyPerUnit: 10,
    expirationPenaltyPerUnit: 1,
  },
  searchParameters: {
    maxIterations: 100,
  },
};
