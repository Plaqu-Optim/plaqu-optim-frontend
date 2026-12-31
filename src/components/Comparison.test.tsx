import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ComparisonResult } from './ComparisonResult';
import { ComparisonSection } from './ComparisonSection';
import { referenceComparison } from '../examples/referenceComparison';
import { compareScenario, isComparisonResponse } from '../api/comparison';

afterEach(() => vi.unstubAllGlobals());
const pickup = {
  id: 'b2', hospitalId: 'B', loadOnArrival: 1, loadAfterDelivery: 1, loadAfterCollection: 4,
  operations: [{ transferId: 't2', type: 'pickup', lotId: 'BY', category: 'Y', quantity: 3, loadAfter: 4 }],
};

describe('F7 comparaison', () => {
  it('présente le gain et les arrêts indépendants des deux recherches tabou', () => {
    const search = { greedyAttempts: 1, iterations: 1, improvements: 1, stopReason: 'max_iterations' };
    const { combined, separated } = referenceComparison;
    const result = {
      ...referenceComparison, method: 'tabu',
      combined: { ...combined, search, indicators: { ...combined.indicators, initialGreedy: { totalCost: 46 } } },
      separated: { ...separated, indicators: { ...separated.indicators, initialGreedy: { totalCost: 38 } },
        search: { ...search, iterations: 0, improvements: 0, stopReason: 'no_admissible_neighbor' } },
    };
    if (!isComparisonResponse(result)) throw new Error('Comparaison invalide');
    render(<ComparisonResult result={result} />);
    expect(screen.getByText('Gain sur le glouton de 24 points')).toBeTruthy();
    expect(screen.getByText('Coût initial conservé')).toBeTruthy();
    expect(screen.getByText('1 itération · Limite d’itérations atteinte')).toBeTruthy();
    expect(screen.getByText('0 itérations · Aucun voisin admissible')).toBeTruthy();
    expect(isComparisonResponse({ ...result, combined })).toBe(false);
    expect(isComparisonResponse({ ...result, combined: { ...result.combined, search: { ...search, stopReason: 'invalid' } } })).toBe(false);
  });
  it('affiche les écarts par lot uniquement dans le panneau concerné', () => {
    const missing = { lotId: 'AX', destination: 'B', quantity: 4 };
    const result = { ...referenceComparison, separated: { ...referenceComparison.separated, missingTransfers: [missing] } };
    expect(isComparisonResponse(result)).toBe(true);
    render(<ComparisonResult result={result} />);
    const panel = screen.getByRole('article', { name: 'Visites séparées' });
    expect(within(panel).getByText('Lot AX vers B · 4 unités')).toBeTruthy();
    expect(screen.getAllByText(/Livraisons en moins/)).toHaveLength(1);
    expect(isComparisonResponse({ ...result, separated: {
      ...result.separated, missingTransfers: [{ ...missing, quantity: -2 }],
    } })).toBe(false);
  });
  it('distingue les opérations de deux passages à B dans le seul mode détaillé', () => {
    const delivery = {
      id: 'b1', hospitalId: 'B', loadOnArrival: 4, loadAfterDelivery: 0, loadAfterCollection: 0,
      operations: [{ transferId: 't1', type: 'delivery', lotId: 'AX', category: 'X', quantity: 4, loadAfter: 0 }],
    };
    const detour = {
      ...pickup, id: 'd1', hospitalId: 'D', loadOnArrival: 0, loadAfterDelivery: 0, loadAfterCollection: 1,
      operations: [{ ...pickup.operations[0], transferId: 't3', lotId: 'DX', category: 'X', quantity: 1, loadAfter: 1 }],
    };
    const result = { ...referenceComparison, separated: { ...referenceComparison.separated, route: [delivery, detour, pickup] } };
    if (!isComparisonResponse(result)) throw new Error('Comparaison invalide');
    render(<ComparisonResult result={result} />);
    fireEvent.click(screen.getByText(/Opérations et charges · Visites séparées/));
    expect(screen.queryByText(/Opérations et charges · Visites combinées/)).toBeNull();
    const first = screen.getByRole('article', { name: 'Visite b1 · B' });
    const second = screen.getByRole('article', { name: 'Visite b2 · B' });
    expect(within(first).getByText('Lot AX')).toBeTruthy();
    expect(within(first).queryByText('Lot BY')).toBeNull();
    expect(within(second).getByText('Lot BY')).toBeTruthy();
    expect(within(second).getByText('Charge : 1 → 4')).toBeTruthy();
  });
  it('refuse les mesures incomplètes ou incohérentes sans rejeter les visites compactes', () => {
    const valid = (visit: unknown) => isComparisonResponse({
      ...referenceComparison, separated: { ...referenceComparison.separated, route: [visit] },
    });
    expect(valid({ id: 'b2', hospitalId: 'B' })).toBe(true);
    expect(valid(pickup)).toBe(true);
    expect(valid({ ...pickup, operations: [] })).toBe(false);
    expect(valid({ ...pickup, loadOnArrival: undefined })).toBe(false);
    expect(valid({ ...pickup, loadAfterCollection: 3 })).toBe(false);
    expect(valid({ ...pickup, operations: [{ ...pickup.operations[0], loadAfter: 0 }] })).toBe(false);
  });
  it('affiche les deux résultats, les visites répétées et les déficits supplémentaires', () => {
    render(<ComparisonResult result={referenceComparison} />);
    const combined = screen.getByRole('article', { name: 'Visites combinées' });
    const separated = screen.getByRole('article', { name: 'Visites séparées' });
    expect(within(combined).getByText('22 points')).toBeTruthy();
    expect(within(separated).getByText('38 points')).toBeTruthy();
    expect(within(separated).getByText(/5 visite/)).toBeTruthy();
    const visits = within(separated).getAllByRole('listitem');
    expect(visits.map(item => item.querySelector('small')?.textContent)).toEqual(['a1', 'b1', 'a2', 'b2', 'c1']);
    expect(screen.getByText('+16 points')).toBeTruthy();
    expect(screen.getByText('+1 unité')).toBeTruthy();
    const row = screen.getByRole('row', { name: /Déficit \(unités\)/ });
    expect(within(row).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['0', '1', '+1 unité']);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('gère des tournées vides et signale les écarts incohérents', () => {
    render(<ComparisonResult result={{ ...referenceComparison, combined: { ...referenceComparison.combined, route: [] } }} />);
    expect(screen.getByText('Tournée vide.')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
  it('appelle /compare avec le scénario et gère une réponse invalide', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => referenceComparison });
    vi.stubGlobal('fetch', fetch);
    const scenario = { date: '2026-12-01' };
    await expect(compareScenario(scenario)).resolves.toEqual(referenceComparison);
    expect(fetch.mock.calls[0][0]).toMatch(/\/compare$/);
    expect(fetch.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(scenario);
    fetch.mockResolvedValue({ ok: true, json: async () => ({ combined: {} }) });
    await expect(compareScenario(scenario)).rejects.toThrow('incompatible');
    fetch.mockResolvedValue({ ok: false, status: 503 });
    await expect(compareScenario(scenario)).rejects.toThrow('503');
    expect(isComparisonResponse({ ...referenceComparison, convention: 'unknown' })).toBe(false);
  });
  it('affiche chargement et erreurs sans soumission double', async () => {
    let reject!: (reason: Error) => void;
    const loader = vi.fn(() => new Promise<typeof referenceComparison>((_, fail) => { reject = fail; }));
    render(<ComparisonSection scenario={{}} loadComparison={loader} />);
    fireEvent.click(screen.getByRole('button', { name: 'Comparer via l’API' }));
    expect(screen.getByRole('status')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Comparaison en cours…' }) as HTMLButtonElement).disabled).toBe(true);
    reject(new Error('Connexion indisponible'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Connexion indisponible'));
    expect(loader).toHaveBeenCalledTimes(1);
  });
  it('affiche une réponse réelle et annule une requête lors du changement de scénario', async () => {
    const loader = vi.fn().mockResolvedValue(referenceComparison);
    const view = render(<ComparisonSection scenario={{ id: 1 }} loadComparison={loader} />);
    fireEvent.click(screen.getByRole('button', { name: 'Comparer via l’API' }));
    await waitFor(() => expect(screen.getByText('+16 points')).toBeTruthy());
    expect(screen.queryByText(/Maquette d’affichage fictive/)).toBeNull();
    view.rerender(<ComparisonSection scenario={{ id: 2 }} loadComparison={loader} />);
    expect(screen.queryByText('+16 points')).toBeNull();
    expect(loader.mock.calls[0][1].aborted).toBe(true);
  });
  it('garde le mode API désactivé sans scénario et identifie la maquette', () => {
    render(<ComparisonSection />);
    expect((screen.getByRole('button', { name: 'Comparer via l’API' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher la maquette de comparaison' }));
    expect(screen.getByText(/Maquette d’affichage fictive/)).toBeTruthy();
  });
});
