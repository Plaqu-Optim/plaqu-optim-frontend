import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { setStoredToken } from '../src/api/client';
import ResultsPage from '../src/pages/ResultsPage';
import { ShortageTable } from '../src/features/shortages/ShortageTable';
import { referenceIndicators } from '../src/examples/referenceIndicators';

afterEach(() => {
  vi.unstubAllGlobals();
  setStoredToken(null);
});

describe('Intégration F5 / F6 / F9', () => {
  it('arrondit les mesures de Marrakech uniquement dans les cartes', () => {
    const value = 14.599999999999998;
    const { container } = render(<ResultsPage result={{
      mode: 'tabu', route: [], distanceKm: value, initialGreedy: { totalCost: value },
      costBreakdown: { transport: value, shortage: 0, expiration: 0, total: value },
    }} />);
    expect(screen.getByText('14,6 km')).toBeTruthy();
    expect(screen.getAllByText('14,6 pts')).toHaveLength(3);
    expect(container.querySelector('.raw-json pre')?.textContent).toContain(String(value));
  });

  it('conserve le scénario F2/F3 lors de la navigation et l’envoie à l’API', async () => {
    setStoredToken('test-token');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/auth/me')) {
        return new Response(JSON.stringify({ id: 'u1', email: 'test@hopital.fr', created_at: '2027-01-01T00:00:00Z' }), { status: 200 });
      }
      return new Response(JSON.stringify({
        id: 'run-1', result: { route: ['O', 'A', 'O'], remainingShortages: [] },
      }), { status: 201 });
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    const date = await screen.findByLabelText('Date du scénario');
    fireEvent.change(date, { target: { value: '2026-12-03' } });
    fireEvent.click(screen.getByRole('button', { name: 'Résultats' }));
    fireEvent.click(screen.getByRole('button', { name: 'Scénario' }));
    expect((screen.getByLabelText('Date du scénario') as HTMLInputElement).value).toBe('2026-12-03');
    fireEvent.click(screen.getByRole('button', { name: 'Valider et calculer' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [url, options] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toBe('/runs');
    const payload = JSON.parse(String(options.body));
    expect(payload.scenario.date).toBe('2026-12-03');
    expect(payload.scenario.searchParameters).toBeUndefined();
    expect(payload.parameters.maxIterations).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByText('Ordre de visite (tournée retournée)')).toBeTruthy());
  });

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
