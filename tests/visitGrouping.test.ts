import { expect, it } from 'vitest';
import { groupTransfersByStop } from '../src/features/workflow/resultUtils';

it('sépare deux passages au même hôpital et rassemble les lots par visite', () => {
  const groups = groupTransfersByStop([
    { hospitalId: 'B', visitId: 'b1', lotId: 'AX', loadBefore: 4, loadAfter: 2 },
    { hospitalId: 'B', visitId: 'b2', lotId: 'BY', loadBefore: 0, loadAfter: 3 },
    { visitId: 'b1', lotId: 'DX', loadBefore: 2, loadAfter: 0 },
  ]);
  expect(groups.map(g => [g.stop, g.visitId, g.loadTrace])).toEqual([
    ['B', 'b1', '4 → 2 → 0'], ['B', 'b2', '0 → 3'],
  ]);
  expect(groups[0].operations.map(op => op.lotId)).toEqual(['AX', 'DX']);
});

it('ne fusionne pas les visites non identifiées séparées par un autre arrêt', () => {
  const groups = groupTransfersByStop([{ hospital: 'B' }, { hospital: 'C' }, { hospital: 'B' }]);
  expect(groups.map(g => g.stop)).toEqual(['B', 'C', 'B']);
});
