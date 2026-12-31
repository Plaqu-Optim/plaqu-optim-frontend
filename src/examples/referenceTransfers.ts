import type { TransferStep } from '../types/optimization';

/** Opérations du plan imposé, indépendantes des réponses de l’API. */
export const referenceTransfers: TransferStep[] = [
  { visitId: 'vA', hospital: 'A', action: 'Collecte', lotId: 'AX', category: 'X', quantity: 4, loadBefore: 0, loadAfter: 4 },
  { visitId: 'vB', hospital: 'B', action: 'Livraison', lotId: 'AX', category: 'X', quantity: 4, loadBefore: 4, loadAfter: 0 },
  { visitId: 'vB', hospital: 'B', action: 'Collecte', lotId: 'BY', category: 'Y', quantity: 3, loadBefore: 0, loadAfter: 3 },
  { visitId: 'vC', hospital: 'C', action: 'Livraison', lotId: 'BY', category: 'Y', quantity: 3, loadBefore: 3, loadAfter: 0 },
];
