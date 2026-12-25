import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ResultIndicators } from './ResultIndicators';
import { referenceIndicators } from '../examples/referenceIndicators';
import ResultsPage from '../pages/ResultsPage';

describe('F5 indicateurs', () => {
  it('affiche le coût fixe, les unités et les valeurs nulles', () => {
    render(<ResultIndicators result={referenceIndicators} />);
    expect(screen.getByText('22 points')).toBeTruthy();
    expect(screen.getByText('20 points')).toBeTruthy();
    expect(screen.getByText('2 points')).toBeTruthy();
    expect(screen.getByText('0 points')).toBeTruthy();
    expect(screen.getByText('20 km')).toBeTruthy();
    expect(screen.getByText('0 ms')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('affiche une pénurie partielle et un glouton de coût nul', () => {
    render(<ResultIndicators result={{ ...referenceIndicators, initialGreedy: { totalCost: 0 }, remainingShortages: [{ hospitalId: 'Hôpital B', category: 'X', quantity: 3 }] }} />);
    expect(screen.getByText('Hôpital B')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Coût du glouton initial')).toBeTruthy();
  });
  it('signale un total incohérent sans remplacer la valeur reçue', () => {
    render(<ResultIndicators result={{ ...referenceIndicators, costBreakdown: { ...referenceIndicators.costBreakdown, total: 99 } }} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('99 points')).toBeTruthy();
  });
  it('gère un résultat sans déficit et garde les exemples hors affichage initial', () => {
    const view = render(<ResultIndicators result={{ ...referenceIndicators, remainingShortages: [] }} />);
    expect(screen.getByText('Aucun déficit restant.')).toBeTruthy();
    view.unmount();
    render(<ResultsPage />);
    expect(screen.queryByText('22 points')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Afficher l’exemple de référence' }));
    expect(screen.getByText('22 points')).toBeTruthy();
    expect(screen.getByText(/Ce résultat ne provient pas/)).toBeTruthy();
  });
});
