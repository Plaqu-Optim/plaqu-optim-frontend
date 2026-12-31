import { useState } from 'react';
import ScenarioPage from './pages/ScenarioPage';
import ResultsPage from './pages/ResultsPage';
import type { OptimizationResponse, ScenarioRequest } from './types/optimization';
import type { ScenarioInput } from './types/scenario';

export default function App() {
  const [page, setPage] = useState<'scenario' | 'results'>('scenario');
  const [scenarioText, setScenarioText] = useState<string>('');
  const [result, setResult] = useState<OptimizationResponse | null>(null);
  const [resultScenario, setResultScenario] = useState<{ capacity?: number; depot?: string }>({});

  function handleOptimizationSuccess(nextResult: OptimizationResponse, scenario: ScenarioInput | ScenarioRequest) {
    setResult(nextResult);
    // Associer le résultat au scénario effectivement envoyé, pas à une édition ultérieure.
    setResultScenario({ capacity: scenario.vehicleCapacity, depot: scenario.depot });
    setPage('results');
  }

  return <main>
    <header><p>Prototype de redistribution entre hôpitaux</p><h1>Plaqu’Optim</h1></header>
    <nav aria-label="Navigation principale">
      <button aria-pressed={page === 'scenario'} onClick={() => setPage('scenario')}>Scénario</button>
      <button aria-pressed={page === 'results'} onClick={() => setPage('results')}>Résultats</button>
    </nav>
    <div hidden={page !== 'scenario'}>
      <ScenarioPage
          scenarioText={scenarioText}
          onScenarioTextChange={setScenarioText}
          onOptimizationSuccess={handleOptimizationSuccess}
          hasResult={result !== null}
        />
    </div>
    {page === 'results' && <ResultsPage result={result} vehicleCapacity={resultScenario.capacity} depot={resultScenario.depot} />}
  </main>;
}
