import { useState } from 'react';
import { ComparisonSection } from './components/ComparisonSection';
import { Header } from './components/layout/Header';
import { Sidebar, type NavPage } from './components/layout/Sidebar';
import ScenarioPage from './pages/ScenarioPage';
import ResultsPage from './pages/ResultsPage';
import type { OptimizationResponse, ScenarioRequest } from './types/optimization';
import type { ScenarioInput } from './types/scenario';

export default function App() {
  const [page, setPage] = useState<NavPage>('scenario');
  const [comparisonInput, setComparisonInput] = useState<ScenarioInput | ScenarioRequest>();
  const [scenarioText, setScenarioText] = useState<string>('');
  const [result, setResult] = useState<OptimizationResponse | null>(null);

  function handleOptimizationSuccess(nextResult: OptimizationResponse) {
    setResult(nextResult);
    setPage('results');
  }

  return (
    <div className="app-shell">
      <Sidebar page={page} hasResult={result !== null} onNavigate={setPage} />
      <div className="app-main">
        <Header page={page} />
        <main className="app-content">
          {page === 'compare' && (
            <div className="stack">
              <ComparisonSection scenario={comparisonInput} />
            </div>
          )}
          <div hidden={page !== 'scenario'}>
            <ScenarioPage
              scenarioText={scenarioText}
              onScenarioTextChange={setScenarioText}
              onComparisonInput={setComparisonInput}
              onOptimizationSuccess={handleOptimizationSuccess}
              hasResult={result !== null}
            />
          </div>
          {page === 'results' && <ResultsPage result={result} />}
        </main>
      </div>
    </div>
  );
}
