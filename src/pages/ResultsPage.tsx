import { ComparisonSection } from '../components/ComparisonSection';
import { useState } from 'react';
import { ResultIndicators } from '../components/ResultIndicators';
import { referenceIndicators } from '../examples/referenceIndicators';
import type { ResultIndicators as Indicators } from '../types/results';

export default function ResultsPage({ result, scenario }: { result?: Indicators; scenario?: unknown }) {
  const [showExample, setShowExample] = useState(false);
  if (result) return <><ResultIndicators result={result} /><ComparisonSection scenario={scenario} /></>;
  return <>
    <section><h2>Résultats</h2><p>Aucun calcul exécuté. Le calcul réel sera connecté après intégration de l’API.</p>
      <button onClick={() => setShowExample(value => !value)}>{showExample ? 'Masquer' : 'Afficher'} l’exemple de référence</button>
    </section>
    {showExample && <><p className="notice">Exemple pédagogique du plan imposé A–B–C. Ce résultat ne provient pas d’un calcul API ; le temps affiché est une valeur illustrative nulle.</p><ResultIndicators result={referenceIndicators} /></>}
    <ComparisonSection scenario={scenario} />
  </>;
}
