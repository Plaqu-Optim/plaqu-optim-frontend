import { useEffect, useRef, useState } from 'react';
import { compareScenario } from '../api/comparison';
import { referenceComparison } from '../examples/referenceComparison';
import type { ComparisonResponse } from '../types/comparison';
import { ComparisonResult } from './ComparisonResult';

type Props = { scenario?: unknown; loadComparison?: typeof compareScenario };
export function ComparisonSection({ scenario, loadComparison = compareScenario }: Props) {
  const [result, setResult] = useState<ComparisonResponse | null>(null);
  const [source, setSource] = useState<'example' | 'api'>('api');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    setResult(null); setError(''); setLoading(false);
    return () => { active.current?.abort(); };
  }, [scenario]);
  async function calculate() {
    if (scenario === undefined || loading) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true); setError(''); setResult(null); setSource('api');
    try {
      const data = await loadComparison(scenario, controller.signal);
      if (!controller.signal.aborted) setResult(data);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Comparaison indisponible.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return <>
    <section><h2>Comparer les deux modes</h2>
      <p>{scenario === undefined
        ? 'Dans Scénario, corrigez les champs ou appliquez les modifications JSON avant de comparer.'
        : 'Les deux modes utilisent les mêmes données de l’onglet Scénario.'}</p>
      <div className="comparison-actions">
        <button className="primary" disabled={scenario === undefined || loading} onClick={calculate}>{loading ? 'Comparaison en cours…' : 'Comparer via l’API'}</button>
        <button disabled={loading} onClick={() => { setResult(referenceComparison); setSource('example'); setError(''); }}>Afficher la maquette de comparaison</button>
      </div>
      {loading && <p role="status">Calcul des deux modes en cours.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
    {result && <>{source === 'example' && <p className="notice">Maquette d’affichage fictive : ces deux résultats ne proviennent pas de l’API et ne prouvent pas la faisabilité du mode séparé.</p>}<ComparisonResult result={result} /></>}
  </>;
}
