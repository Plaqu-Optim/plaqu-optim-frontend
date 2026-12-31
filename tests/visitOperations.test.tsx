import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import ResultsPage from '../src/pages/ResultsPage';

it('lit les opérations B2 sans afficher une deuxième fois les transferts globaux', () => {
  render(<ResultsPage result={{
    mode: 'reference', distanceKm: 20,
    costBreakdown: { transport: 20, shortage: 0, expiration: 2, total: 22 },
    route: [{
      hospitalId: 'B', visitId: 'V2', loadOnArrival: 4, loadAfterDelivery: 0, loadAfterCollection: 3,
      operations: [
        { type: 'delivery', lotId: 'AX', category: 'X', quantity: 4, loadAfter: 0 },
        { type: 'pickup', lotId: 'BY', category: 'Y', quantity: 3, loadAfter: 3 },
      ],
    }],
    transfers: [{ id: 'T1', lotId: 'AX', origin: 'A', destination: 'B', quantity: 4 }],
  }} />);
  const card = within(screen.getByRole('article', { name: 'Visite V2 · B' }));
  expect(card.getAllByRole('definition').map(el => el.textContent)).toEqual(['4', '0', '3']);
  expect(card.getByText('Livraison')).toBeTruthy();
  expect(card.getByText('Collecte')).toBeTruthy();
  expect(card.getByText('Charge : 0 → 3')).toBeTruthy();
  expect(screen.getByText('22 pts')).toBeTruthy();
  expect(screen.queryByText('Réponse réelle de l’API')).toBeNull();
});

it('préserve les déficits B2 et les distances nulles quand la tournée est vide', () => {
  const payload = {
    mode: 'no-sharing', route: [], transfers: [], distanceKm: 0,
    costBreakdown: { transport: 0, shortage: 70, expiration: 10, total: 80 },
    remainingShortages: [{ hospitalId: 'B', category: 'X', quantity: 4 }],
  };
  render(<ResultsPage result={payload} />);
  expect(screen.getByText('Hôpital B')).toBeTruthy();
  expect(screen.getByText('0 km')).toBeTruthy();
  expect(screen.getByText('80 pts')).toBeTruthy();
});
