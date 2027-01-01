import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import ResultsPage from '../pages/ResultsPage';
import { VehicleLoadChart } from './VehicleLoadChart';
import { buildVisitLoads, readCapacity, REFERENCE_LOAD_ROUTE } from './vehicleLoadSeries';

const referenceTransfers = [
  { visitId: 'vA', hospital: 'A', action: 'Collecte', loadBefore: 0, loadAfter: 4 },
  { visitId: 'vB', hospital: 'B', action: 'Livraison', loadBefore: 4, loadAfter: 0 },
  { visitId: 'vB', hospital: 'B', action: 'Collecte', loadBefore: 0, loadAfter: 3 },
  { visitId: 'vC', hospital: 'C', action: 'Livraison', loadBefore: 3, loadAfter: 0 },
];
const referenceRoute = ['O', 'A', 'B', 'C', 'O'];
const values = (visits: ReturnType<typeof buildVisitLoads>) => visits.map(v => [v.arrival, v.afterDelivery, v.departure]);

afterEach(() => vi.unstubAllGlobals());

describe('F8 : série de charge', () => {
  it('conserve les trois mesures de chaque visite et les zéros du plan imposé', () => {
    expect(values(buildVisitLoads(REFERENCE_LOAD_ROUTE, undefined))).toEqual([[0, 0, 4], [4, 0, 3], [3, 0, 0]]);
    expect(values(buildVisitLoads(referenceRoute, referenceTransfers, 'O'))).toEqual([[0, 0, 4], [4, 0, 3], [3, 0, 0]]);
  });

  it('ordonne les visites selon la tournée même si les groupes de transferts sont reçus dans un autre ordre', () => {
    const groups = [referenceTransfers[3], ...referenceTransfers.slice(0, 3)];
    expect(values(buildVisitLoads(referenceRoute, groups, 'O'))).toEqual([[0, 0, 4], [4, 0, 3], [3, 0, 0]]);
  });

  it('garde deux passages au même site distincts grâce à leur identifiant', () => {
    const route = [{ visitId: 'b1', hospitalId: 'B' }, { visitId: 'a1', hospitalId: 'A' }, { visitId: 'b2', hospitalId: 'B' }];
    const operations = [
      { visitId: 'b2', hospitalId: 'B', action: 'delivery', loadBefore: 4, loadAfter: 0 },
      { visitId: 'b1', hospitalId: 'B', action: 'pickup', loadBefore: 0, loadAfter: 2 },
      { visitId: 'a1', hospitalId: 'A', action: 'pickup', loadBefore: 2, loadAfter: 4 },
    ];
    const visits = buildVisitLoads(route, operations);
    expect(visits.map(v => v.visitId)).toEqual(['b1', 'a1', 'b2']);
    expect(values(visits)).toEqual([[0, 0, 2], [2, 2, 4], [4, 0, 0]]);
  });

  it('ne rattache pas des charges ambiguës à des passages répétés sans identifiant', () => {
    expect(values(buildVisitLoads(['B', 'B'], [{ hospital: 'B', action: 'pickup', loadBefore: 0, loadAfter: 2 }]))).toEqual([[null, null, null], [null, null, null]]);
  });

  it('ne reconstruit aucune charge à partir des quantités et conserve les données partielles', () => {
    expect(values(buildVisitLoads(['A', 'B'], [
      { hospital: 'A', action: 'pickup', quantity: 4, loadAfter: 4 },
      { hospital: 'B', action: 'delivery', quantity: 4, loadBefore: 4 },
    ]))).toEqual([[null, null, 4], [4, null, null]]);
    expect(values(buildVisitLoads([{ hospitalId: 'A', loadArrival: 0, loadDeparture: -1 }], []))).toEqual([[0, null, null]]);
  });

  it('préfère les mesures explicites de visite et refuse les valeurs invalides', () => {
    const visits = buildVisitLoads([{ hospitalId: 'A', arrival: 1, after_delivery: 0, departure: 2 }], referenceTransfers);
    expect(values(visits)).toEqual([[1, 0, 2]]);
    expect(readCapacity(4)).toBe(4);
    expect([0, -1, NaN, Infinity, '4', 2.5, null].map(readCapacity)).toEqual(Array(7).fill(null));
    expect(buildVisitLoads([], referenceTransfers)).toEqual([]);
  });
});

describe('F8 : graphique et intégration', () => {
  it('affiche neuf points, la ligne horizontale Q=4 et la charge de B', () => {
    const { container } = render(<VehicleLoadChart route={referenceRoute} transfers={referenceTransfers} capacity={4} depot="O" />);
    expect(container.querySelectorAll('circle')).toHaveLength(9);
    const line = screen.getByTestId('vehicle-capacity-line');
    expect(line.getAttribute('y1')).toBe(line.getAttribute('y2'));
    expect(screen.getByText('Capacité Q : 4 unités')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Charges détaillées par visite' })).getByText(/à B.*Arrivée 4 ; Après dépôt 0 ; Après collecte 3/)).toBeTruthy();
  });

  it('affiche un dépassement sans tronquer la courbe et ignore une capacité inconnue', () => {
    const { rerender, container } = render(<VehicleLoadChart route={REFERENCE_LOAD_ROUTE} capacity={3} />);
    expect(screen.getByRole('status').textContent).toContain('dépasse');
    expect(container.querySelectorAll('.vehicle-load-overflow')).toHaveLength(2);
    rerender(<VehicleLoadChart route={REFERENCE_LOAD_ROUTE} />);
    expect(screen.queryByTestId('vehicle-capacity-line')).toBeNull();
    expect(screen.getByText(/Capacité non fournie/)).toBeTruthy();
  });

  it('interrompt une courbe incomplète et traite une tournée vide', () => {
    const { rerender, container } = render(<VehicleLoadChart route={[{ hospitalId: 'A', arrival: 0, departure: 4 }]} capacity={4} />);
    expect(container.querySelector('.vehicle-load-path')?.getAttribute('d')?.match(/M/g)).toHaveLength(2);
    expect(screen.getByText(/valeurs non fournies/)).toBeTruthy();
    rerender(<VehicleLoadChart route={[]} capacity={4} />);
    expect(screen.getByText('Aucune visite à représenter.')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('affiche le plan de référence uniquement sur demande et ne le substitue pas à une réponse API', () => {
    const { rerender } = render(<ResultsPage />);
    expect(screen.queryByRole('img', { name: /Charge en unités/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: "Afficher l'exemple de référence" }));
    expect(screen.getByRole('img', { name: /Charge en unités/ })).toBeTruthy();
    expect(screen.getByText('Capacité Q : 4 unités')).toBeTruthy();
    rerender(<ResultsPage result={{ route: ['A'], transfers: [] }} />);
    expect(screen.getByText('Aucune charge fournie pour les visites de cette tournée.')).toBeTruthy();
    expect(screen.queryByRole('img', { name: /Charge en unités/ })).toBeNull();
  });

  it('conserve la capacité du scénario effectivement soumis', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ route: referenceRoute, transfers: referenceTransfers }), { status: 200 })));
    render(<App />);
    fireEvent.change(screen.getByLabelText('Capacité du véhicule'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Valider et calculer' }));
    await waitFor(() => expect(screen.getByText('Capacité Q : 6 unités')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Scénario' }));
    fireEvent.change(screen.getByLabelText('Capacité du véhicule'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Résultats' }));
    expect(screen.getByText('Capacité Q : 6 unités')).toBeTruthy();
    expect(screen.queryByText('Capacité Q : 8 unités')).toBeNull();
  });
});
