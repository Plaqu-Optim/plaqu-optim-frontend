import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ScenarioPage from '../src/pages/ScenarioPage';
import ResultsPage from '../src/pages/ResultsPage';
import HistoryPage from '../src/pages/HistoryPage';
import type { OptimizationResponse } from '../src/types/optimization';
import type { RecordedRun } from '../src/types/runs';
import { referenceScenario } from '../src/examples/referenceScenario';

afterEach(() => vi.unstubAllGlobals());

it('enregistre une seule fois le calcul, affiche son résultat et relit l’historique sans écriture', async () => {
  const runs: RecordedRun[] = [];
  const result = {
    mode: 'tabu', route: [], transfers: [], remainingShortages: [],
    distanceKm: 20, expiredUnits: 0, runtimeMs: 1,
    costBreakdown: { transport: 20, shortage: 0, expiration: 0, total: 20 },
  };
  const request = vi.fn(async (url: RequestInfo | URL, options?: RequestInit) => {
    if (String(url) !== '/runs') throw new Error('Unexpected endpoint');
    if (options?.method === 'POST') {
      const payload = JSON.parse(String(options.body));
      const run: RecordedRun = {
        id: 'run-1', created_at: '2027-01-02T12:00:00Z', engine_version: 'test',
        scenario: payload.scenario, parameters: payload.parameters,
        seed: null, result, replay_of: null,
      };
      runs.push(run);
      return new Response(JSON.stringify(run), { status: 201 });
    }
    return new Response(JSON.stringify(runs), { status: 200 });
  });
  vi.stubGlobal('fetch', request);

  function Workflow() {
    const [page, setPage] = useState<'scenario' | 'results' | 'history'>('scenario');
    const [value, setValue] = useState<OptimizationResponse | null>(null);
    const showResult = (next: OptimizationResponse) => { setValue(next); setPage('results'); };
    return <>
      <button onClick={() => setPage('history')}>Historique test</button>
      {page === 'scenario' && <ScenarioPage onOptimizationSuccess={showResult} />}
      {page === 'results' && <ResultsPage result={value} />}
      {page === 'history' && <HistoryPage onSelectRun={showResult} />}
    </>;
  }
  render(<Workflow />);
  const calculate = screen.getByRole('button', { name: 'Calculer la tournée' });
  fireEvent.click(calculate);
  fireEvent.click(calculate);
  expect(await screen.findByText('Réponse réelle de l’API')).toBeTruthy();
  expect(screen.getByText('Coût total').nextElementSibling?.textContent).toContain('20');
  const posts = request.mock.calls.filter(([, options]) => options?.method === 'POST');
  expect(posts).toHaveLength(1);
  const payload = JSON.parse(String(posts[0][1]?.body));
  expect(payload.scenario.date).toBeTruthy();
  expect(payload.scenario.searchParameters).toBeUndefined();
  expect(payload.parameters.maxIterations).toBeGreaterThan(0);
  expect(runs).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Historique test' }));
  expect(await screen.findByText('test')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
  expect(await screen.findByText('test')).toBeTruthy();
  expect(runs).toHaveLength(1);
  expect(request.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
});

it('conserve le JSON saisi et affiche l’erreur si l’enregistrement échoue', async () => {
  const request = vi.fn(async () => new Response(
    JSON.stringify({ detail: 'Historique indisponible' }), { status: 503 },
  ));
  vi.stubGlobal('fetch', request);
  const onSuccess = vi.fn();
  render(<ScenarioPage onOptimizationSuccess={onSuccess} />);
  fireEvent.click(screen.getByRole('tab', { name: 'JSON brut' }));
  const input = screen.getByRole('textbox', { name: /Scénario JSON envoyé/ });
  const json = JSON.stringify(referenceScenario);
  fireEvent.change(input, { target: { value: json } });
  fireEvent.click(screen.getByRole('button', { name: 'Lancer le calcul' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Historique indisponible');
  expect((input as HTMLTextAreaElement).value).toBe(json);
  expect(request).toHaveBeenCalledTimes(1);
  expect(onSuccess).not.toHaveBeenCalled();
});
