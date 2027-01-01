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
const PROVISIONAL_DISTANCES = [
  { origin: 'O', destination: 'A', km: 5 },
  { origin: 'O', destination: 'B', km: 7 },
  { origin: 'O', destination: 'C', km: 5 },
  { origin: 'A', destination: 'O', km: 5 },
  { origin: 'A', destination: 'B', km: 5 },
  { origin: 'A', destination: 'C', km: 7 },
  { origin: 'B', destination: 'O', km: 7 },
  { origin: 'B', destination: 'A', km: 5 },
  { origin: 'B', destination: 'C', km: 5 },
  { origin: 'C', destination: 'O', km: 5 },
  { origin: 'C', destination: 'A', km: 7 },
  { origin: 'C', destination: 'B', km: 5 },
];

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
  distances: PROVISIONAL_DISTANCES.map((d) => ({ ...d })),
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
  distances: PROVISIONAL_DISTANCES.map((d) => ({ ...d })),
  costParameters: {
    distanceCostPerKm: 1,
    shortagePenaltyPerUnit: 10,
    expirationPenaltyPerUnit: 1,
  },
  searchParameters: {
    maxIterations: 100,
  },
};
