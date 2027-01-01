import type { ComparisonPlan, ComparisonResponse } from '../types/comparison';
import { ResultIndicators } from './ResultIndicators';
import { RouteDetails } from './RouteDetails';
import { RouteOrder } from './RouteOrder';

const signed = (value: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(value);
const shortage = (plan: ComparisonPlan) => plan.indicators.remainingShortages.reduce((sum, item) => sum + item.quantity, 0);

const reasons = {
  max_iterations: 'Limite d’itérations atteinte',
  max_without_improvement: 'Limite sans amélioration atteinte',
  no_admissible_neighbor: 'Aucun voisin admissible',
};

function SearchSummary({ plan }: { plan: ComparisonPlan }) {
  const stats = plan.search;
  const initial = plan.indicators.initialGreedy;
  if (!stats || !initial) return null;
  const saved = initial.totalCost - plan.indicators.costBreakdown.total;
  return <div className="notice notice-info">
    <strong>{saved === 0 ? 'Coût initial conservé' :
      `Gain sur le glouton de ${saved.toLocaleString('fr-FR')} ${saved === 1 ? 'point' : 'points'}`}</strong>
    <p>{stats.iterations} {stats.iterations === 1 ? 'itération' : 'itérations'} · {reasons[stats.stopReason]}</p>
  </div>;
}

export function ComparisonResult({ result }: { result: ComparisonResponse }) {
  const { combined, separated, differences } = result;
  const costs = [
    ['Combiné', combined.indicators.costBreakdown.total],
    ['Séparé', separated.indicators.costBreakdown.total],
  ] as const;
  const largestCost = Math.max(...costs.map(([, total]) => total));
  const computed = {
    distanceKm: separated.indicators.distanceKm - combined.indicators.distanceKm,
    visits: separated.route.length - combined.route.length,
    totalCost: separated.indicators.costBreakdown.total - combined.indicators.costBreakdown.total,
    shortageUnits: shortage(separated) - shortage(combined),
  };
  const mismatch = (Object.keys(computed) as (keyof typeof computed)[]).some(k => Math.abs(computed[k] - differences[k]) > 0.000001 * Math.max(1, Math.abs(computed[k]), Math.abs(differences[k])));
  return <section className="comparison-result">
    <h2>Coût total par mode</h2>
    <div className="cost-bars" aria-hidden="true">
      {costs.map(([label, total]) => <div key={label}>
        <span>{label}</span>
        <div className="bar-track"><div style={{ width: largestCost ? (total / largestCost * 100) + '%' : '0%' }} /></div>
        <strong>{total.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} pts</strong>
      </div>)}
    </div>
    {result.method === 'tabu' && <p className="notice notice-info">
      Recherche tabou avec les mêmes limites pour les deux modes. Chaque mode part de sa propre
      tournée gloutonne et conserve le meilleur coût trouvé. L’optimalité n’est pas garantie.
    </p>}
    {result.method === 'greedy' && <p className="notice notice-info">
      Recherche gloutonne avec le même budget pour les deux modes. Une tournée vide signifie
      qu’aucune amélioration n’a été trouvée dans ce budget. L’optimalité reste à vérifier.
    </p>}
    <p>Les écarts indiquent la variation en passant du mode combiné au mode séparé.</p>
    {mismatch && <p role="alert">Les écarts reçus ne correspondent pas aux valeurs des deux résultats.</p>}
    <div className="table-scroll" role="region" aria-label="Synthèse des écarts" tabIndex={0}>
      <table className="comparison-summary">
        <thead><tr>
          <th scope="col">Indicateur</th><th scope="col">Combiné</th>
          <th scope="col">Séparé</th><th scope="col">Écart</th>
        </tr></thead>
        <tbody>{([
          ['Distance (km)', combined.indicators.distanceKm, separated.indicators.distanceKm, differences.distanceKm, 'km'],
          ['Visites', combined.route.length, separated.route.length, differences.visits, ''],
          ['Coût (points)', combined.indicators.costBreakdown.total, separated.indicators.costBreakdown.total, differences.totalCost, 'points'],
          ['Déficit (unités)', shortage(combined), shortage(separated), differences.shortageUnits, Math.abs(differences.shortageUnits) === 1 ? 'unité' : 'unités'],
        ] as const).map(([label, first, second, delta, unit]) => <tr key={label}>
          <th scope="row">{label}</th>
          <td>{first.toLocaleString('fr-FR')}</td><td>{second.toLocaleString('fr-FR')}</td>
          <td>{signed(delta)} {unit}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="comparison-grid">{([
      ['Visites combinées', combined], ['Visites séparées', separated],
    ] as const).map(([label, plan]) => <article key={label} aria-label={label}>
      <h3>{label}</h3>
      <p>{plan.route.length} {plan.route.length === 1 ? 'visite' : 'visites'} · Déficit de {shortage(plan)} {shortage(plan) === 1 ? 'unité' : 'unités'}</p>
      {plan.route.length === 0 ? <p>Tournée vide.</p> :
        <RouteOrder label={`Tournée : ${label}`} stops={plan.route.map(v => ({ id: v.id, name: v.hospitalId }))} />}
      {plan.route.length > 0 && plan.route.every(v => 'operations' in v) &&
        <details className="comparison-operations">
          <summary>Opérations et charges · {label}</summary>
          <RouteDetails showOrder={false} route={plan.route.map(v => ({ ...v, visitId: v.id }))} />
        </details>}
      {plan.missingTransfers && plan.missingTransfers.length > 0 &&
        <div className="notice notice-info">
          <strong>Livraisons en moins par rapport à l’autre mode</strong>
          <ul>{plan.missingTransfers.map(({ lotId, destination, quantity }) =>
            <li key={JSON.stringify([lotId, destination])}>
              Lot {lotId} vers {destination} · {quantity} {quantity === 1 ? 'unité' : 'unités'}
            </li>)}</ul>
          <small>Un autre lot peut couvrir le même besoin. Le déficit tient compte de tous les lots.</small>
        </div>}
      {result.method === 'tabu' && <SearchSummary plan={plan} />}
      <ResultIndicators result={plan.indicators} />
    </article>)}</div>
  </section>;
}
