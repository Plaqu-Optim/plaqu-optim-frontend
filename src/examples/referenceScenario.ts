import type { ScenarioInput } from '../types/scenario';

/** Exemple pédagogique A–B–C du cahier des charges. */
export const referenceScenario: ScenarioInput = {
  date: '2026-12-01',
  hospitals: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
  lots: [
    { id: 'AX', hospitalId: 'A', category: 'O-', quantity: 5, expiresOn: '2026-12-01' },
    { id: 'BY', hospitalId: 'B', category: 'A+', quantity: 3, expiresOn: '2026-12-02' },
  ],
  demands: [
    { hospitalId: 'B', category: 'O-', quantity: 4 },
    { hospitalId: 'C', category: 'A+', quantity: 3 },
  ],
  depot: 'O',
  distances: [
    { origin: 'O', destination: 'A', km: 8 },
    { origin: 'A', destination: 'B', km: 3 },
    { origin: 'B', destination: 'C', km: 4 },
    { origin: 'C', destination: 'O', km: 5 },
  ],
  vehicleCapacity: 4,
  costParameters: { perKm: 1, perShortage: 10, perExpired: 2 },
  searchParameters: { maxIterations: 100, maxWithoutImprovement: 20, tabuTenure: 5 },
};
