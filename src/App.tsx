import { useState } from 'react';
import ScenarioPage from './pages/ScenarioPage';
import ResultsPage from './pages/ResultsPage';
import { optimizeScenario } from './api/client';
import type { ScenarioInput } from './types/scenario';

export default function App() {
  const [page, setPage] = useState<'scenario' | 'results'>('scenario');
  const [apiResult, setApiResult] = useState<unknown>();

  async function calculate(scenario: ScenarioInput) {
    const result = await optimizeScenario(scenario);
    setApiResult(result);
    setPage('results');
  }

  return <main>
    <header><p>Prototype de redistribution entre hôpitaux</p><h1>Plaqu’Optim</h1></header>
    <nav aria-label="Navigation principale">
      <button aria-pressed={page === 'scenario'} onClick={() => setPage('scenario')}>Scénario</button>
      <button aria-pressed={page === 'results'} onClick={() => setPage('results')}>Résultats</button>
    </nav>
    {page === 'scenario' ? <ScenarioPage onScenarioReady={calculate} /> : <ResultsPage apiResult={apiResult} />}
  </main>;
}
