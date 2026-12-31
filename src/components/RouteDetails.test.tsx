import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import ResultsPage from '../pages/ResultsPage';
import { RouteDetails } from './RouteDetails';

it('conserve la position dans la tournée quand des arrêts sont sans données', () => {
  render(<RouteDetails route={['O', 'A', 'B', 'C', 'O']} transfers={[
    { hospital: 'C', action: 'Livraison' }, { hospital: 'B', action: 'Collecte' },
  ]} />);
  expect(screen.getAllByRole('article').map(card => within(card).getByRole('heading').textContent))
    .toEqual(['Visite 3 · B', 'Visite 4 · C']);
});

function phases(card: HTMLElement) {
  return within(card).getAllByRole('definition').map(item => item.textContent);
}

it('montre les trois charges, les lots et les opérations du plan de référence', () => {
  render(<ResultsPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Afficher l’exemple de référence' }));
  const cards = screen.getAllByRole('article');
  const link = screen.getByRole('link', { name: 'Voir l’arrêt 3 · B' });
  expect(link.getAttribute('href')).toBe('#' + screen.getByRole('article', { name: 'Visite vB · B' }).id);
  expect(cards.map(phases)).toEqual([['0', '0', '4'], ['4', '0', '3'], ['3', '0', '0']]);
  expect(within(cards[0]).getByText('Collecte seule')).toBeTruthy();
  expect(within(cards[1]).getByText('Livraison et collecte')).toBeTruthy();
  expect(within(cards[2]).getByText('Livraison seule')).toBeTruthy();
  const rows = within(cards[1]).getAllByRole('listitem');
  expect(rows[0].textContent).toMatch(/Livraison.*Lot AX.*Catégorie X.*4 unités/);
  expect(rows[1].textContent).toMatch(/Collecte.*Lot BY.*Catégorie Y.*3 unités/);
  fireEvent.click(screen.getByRole('button', { name: 'Masquer l’exemple de référence' }));
  expect(screen.queryByText('Lot AX')).toBeNull();
});

it('ne propose pas de lien ambigu pour les visites répétées sans identifiant', () => {
  render(<RouteDetails route={['O', 'B', 'C', 'B', 'O']} transfers={[{ hospital: 'B' }]} />);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByText('Opérations partiellement renseignées')).toBeTruthy();
});

it('suit les identifiants de la tournée même si les transferts arrivent dans un autre ordre', () => {
  render(<RouteDetails
    route={[{ id: 'b1', hospitalId: 'B' }, 'C', { id: 'b2', hospitalId: 'B' }]}
    transfers={[
      { visitId: 'b2', action: 'pickup', loadAfter: 3 },
      { visitId: 'b1', action: 'delivery', loadAfter: 0 },
    ]}
  />);
  const cards = screen.getAllByRole('article');
  expect(cards.map(card => within(card).getByRole('heading').textContent))
    .toEqual(['Visite b1 · B', 'Visite b2 · B']);
  expect(phases(cards[0])).toEqual(['—', '0', '0']);
  expect(phases(cards[1])).toEqual(['—', '—', '3']);
});

it('distingue une tournée vide des données partielles sans injecter l’exemple', () => {
  const { rerender } = render(<RouteDetails route={[]} transfers={[]} />);
  expect(screen.getByText(/Aucune tournée/)).toBeTruthy();
  expect(screen.queryByRole('article')).toBeNull();
  rerender(<RouteDetails route={['O', 'A', 'O']} transfers={[
    { hospital: 'A', action: 'Collecte', quantity: 1 },
  ]} />);
  expect(phases(screen.getByRole('article'))).toEqual(['—', '—', '—']);
  expect(screen.getByText('Lot —')).toBeTruthy();
  expect(screen.getByText('1 unité')).toBeTruthy();
});
