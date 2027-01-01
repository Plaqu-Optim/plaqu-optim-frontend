// Tests sans dépendances npm : node --experimental-strip-types --test src/components/vehicleLoadSeries.node.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildVisitLoads, readCapacity, REFERENCE_LOAD_ROUTE } from './vehicleLoadSeries.ts';

const values = visits => visits.map(v => [v.arrival, v.afterDelivery, v.departure]);
const route = ['O', 'A', 'B', 'C', 'O'];
const transfers = [
  { visitId: 'vA', hospital: 'A', action: 'Collecte', loadBefore: 0, loadAfter: 4 },
  { visitId: 'vB', hospital: 'B', action: 'Livraison', loadBefore: 4, loadAfter: 0 },
  { visitId: 'vB', hospital: 'B', action: 'Collecte', loadBefore: 0, loadAfter: 3 },
  { visitId: 'vC', hospital: 'C', action: 'Livraison', loadBefore: 3, loadAfter: 0 },
];
const expected = [[0, 0, 4], [4, 0, 3], [3, 0, 0]];

test('charges explicites du scénario imposé', () => assert.deepEqual(values(buildVisitLoads(REFERENCE_LOAD_ROUTE)), expected));
test('format F4 et exclusion du dépôt', () => assert.deepEqual(values(buildVisitLoads(route, transfers, 'O')), expected));
test('ordre de tournée, indépendamment de l’ordre des groupes de transferts', () => {
  assert.deepEqual(values(buildVisitLoads(route, [transfers[3], ...transfers.slice(0, 3)], 'O')), expected);
});
test('visites répétées identifiées distinctement', () => {
  const visits = buildVisitLoads([{ visitId: 'b1', hospitalId: 'B' }, { visitId: 'b2', hospitalId: 'B' }], [
    { visitId: 'b2', hospitalId: 'B', action: 'delivery', loadBefore: 3, loadAfter: 0 },
    { visitId: 'b1', hospitalId: 'B', action: 'pickup', loadBefore: 0, loadAfter: 3 },
  ]);
  assert.deepEqual(visits.map(v => v.visitId), ['b1', 'b2']);
  assert.deepEqual(values(visits), [[0, 0, 3], [3, 0, 0]]);
});
test('visites répétées sans identifiant non associées à un groupe ambigu', () => {
  assert.deepEqual(values(buildVisitLoads(['B', 'B'], [transfers[1]])), [[null, null, null], [null, null, null]]);
});
test('mesures partielles, aucun calcul à partir des quantités', () => {
  assert.deepEqual(values(buildVisitLoads(['A', 'B'], [
    { hospital: 'A', action: 'pickup', quantity: 4, loadAfter: 4 },
    { hospital: 'B', action: 'delivery', quantity: 4, loadBefore: 4 },
  ])), [[null, null, 4], [4, null, null]]);
});
test('mesures de visite prioritaires et valeurs invalides ignorées', () => {
  assert.deepEqual(values(buildVisitLoads([{ hospitalId: 'A', arrival: 1, after_delivery: 0, departure: 2 }], transfers)), [[1, 0, 2]]);
  assert.deepEqual(values(buildVisitLoads([{ hospitalId: 'A', loadArrival: 0, loadDeparture: -1 }])), [[0, null, null]]);
});
test('rejet des identifiants de visite incohérents entre sites', () => {
  assert.deepEqual(values(buildVisitLoads([{ visitId: 'v', hospitalId: 'A' }], [
    { visitId: 'v', hospitalId: 'A', action: 'pickup', loadBefore: 0, loadAfter: 3 },
    { visitId: 'v', hospitalId: 'B', action: 'delivery', loadBefore: 3, loadAfter: 0 },
  ])), [[null, null, null]]);
});
test('capacité strictement positive et plan vide', () => {
  assert.equal(readCapacity(4), 4);
  for (const bad of [0, -1, NaN, Infinity, '4', 2.5, undefined, null]) assert.equal(readCapacity(bad), null);
  assert.deepEqual(buildVisitLoads([], transfers), []);
  assert.deepEqual(buildVisitLoads(undefined, transfers), []);
});
