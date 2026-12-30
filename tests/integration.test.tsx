import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ResultsPage from '../src/pages/ResultsPage';
import { ShortageTable } from '../src/features/shortages/ShortageTable';
import { referenceIndicators } from '../src/examples/referenceIndicators';

describe('Intégration F5 / F6 / F9', () => {
  it('conserve l’affichage des résultats F5 complets', () => {
    render(<ResultsPage result={{ ...referenceIndicators, initialGreedy: { totalCost: 0 } }} />);
    expect(screen.getByText('Indicateurs du résultat')).toBeTruthy();
    expect(screen.getByText('Coût du glouton initial')).toBeTruthy();
    expect(screen.queryByText(/Besoins non couverts par hôpital/)).toBeNull();
  });

  it('affiche une seule synthèse et conserve l’avertissement et le coût glouton nul', () => {
    render(<ResultsPage result={{
      costBreakdown: { travelCost: 20, shortagePenalty: 0, expirationPenalty: 2, totalCost: 99 },
      initialGreedy: { totalCost: 0 },
      remainingShortages: [{ hospital: 'B', category: 'X', remaining: 3, delivered: 2 }],
    }} />);
    expect(screen.getByRole('alert').textContent).toContain('totalCost');
    expect(screen.getByText('Coût du glouton initial').nextElementSibling?.textContent).toBe('0 pts');
    expect(screen.getAllByText('Coût total')).toHaveLength(1);
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.queryByText('Indicateurs du résultat')).toBeNull();
  });

  it('ne complète pas les composantes absentes et ne convertit pas les champs F5', () => {
    render(<ResultsPage result={{
      costBreakdown: { totalCost: 7, distanceCost: 7, total: 100, transport: 100 },
      remainingShortages: [],
    }} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Coût de trajet').nextElementSibling?.textContent).toBe('—');
    expect(screen.queryByText('Coût du glouton initial')).toBeNull();
  });

  it('filtre les lignes F9 par hôpital et statut', () => {
    render(<ShortageTable shortages={[
      { hospital: 'A', category: 'X', remaining: 0, delivered: 4 },
      { hospital: 'B', category: 'Y', remaining: 3, delivered: 1, reason: 'Diagnostic reçu' },
    ]} />);
    fireEvent.change(screen.getByLabelText('Hôpital'), { target: { value: 'B' } });
    fireEvent.change(screen.getByLabelText('Statut'), { target: { value: 'unmet' } });
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(within(screen.getByRole('table')).getByText('Diagnostic reçu')).toBeTruthy();
    expect(screen.queryByText('Hôpital A')).toBeNull();
  });

  it('garde l’exemple F5 explicitement séparé et masqué par défaut', () => {
    render(<ResultsPage />);
    expect(screen.queryByText('Indicateurs du résultat')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Afficher l’exemple de référence' }));
    expect(screen.getByText(/Ce résultat ne provient pas/)).toBeTruthy();
    expect(screen.getByText('Indicateurs du résultat')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Masquer l’exemple de référence' }));
    expect(screen.queryByText('Indicateurs du résultat')).toBeNull();
  });
});
