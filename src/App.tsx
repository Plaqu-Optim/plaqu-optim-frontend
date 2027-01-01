import { useState } from 'react';
import { ComparisonSection } from './components/ComparisonSection';
import { Header } from './components/layout/Header';
import { Sidebar, type NavPage } from './components/layout/Sidebar';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import HistoryPage from './pages/HistoryPage';
import ResultsPage from './pages/ResultsPage';
import ScenarioPage from './pages/ScenarioPage';
import type { OptimizationResponse, ScenarioRequest } from './types/optimization';
import type { ScenarioInput } from './types/scenario';

function AuthenticatedApp() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [page, setPage] = useState<NavPage>('scenario');
  const [comparisonInput, setComparisonInput] = useState<ScenarioInput | ScenarioRequest>();
  const [scenarioText, setScenarioText] = useState<string>('');
  const [result, setResult] = useState<OptimizationResponse | null>(null);

  if (isLoading) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <p className="muted">Vérification de la session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  function handleOptimizationSuccess(nextResult: OptimizationResponse) {
    setResult(nextResult);
    setPage('results');
  }

  function handleLogout() {
    setResult(null);
    setScenarioText('');
    setComparisonInput(undefined);
    setPage('scenario');
    logout();
  }

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        hasResult={result !== null}
        userEmail={user?.email}
        onNavigate={setPage}
        onLogout={handleLogout}
      />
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
          {page === 'history' && <HistoryPage onSelectRun={handleOptimizationSuccess} />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  );
}
