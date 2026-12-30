import type { ComparisonPlan, ComparisonResponse } from '../types/comparison';
import { ResultIndicators } from './ResultIndicators';
import { RouteOrder } from './RouteOrder';

const signed = (value: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(value);
const shortage = (plan: ComparisonPlan) => plan.indicators.remainingShortages.reduce((sum, item) => sum + item.quantity, 0);

export function ComparisonResult({ result }: { result: ComparisonResponse }) {
  const { combined, separated, differences } = result;
  const computed = {
    distanceKm: separated.indicators.distanceKm - combined.indicators.distanceKm,
    visits: separated.route.length - combined.route.length,
    totalCost: separated.indicators.costBreakdown.total - combined.indicators.costBreakdown.total,
    shortageUnits: shortage(separated) - shortage(combined),
  };
  const mismatch = (Object.keys(computed) as (keyof typeof computed)[]).some(k => Math.abs(computed[k] - differences[k]) > 0.000001 * Math.max(1, Math.abs(computed[k]), Math.abs(differences[k])));
  return <section className="comparison-result">
    <h2>Comparaison des modes de visite</h2>
    <p>Écarts : mode séparé moins mode combiné. Une valeur positive indique une augmentation.</p>
    {mismatch && <p role="alert">Les écarts reçus ne correspondent pas aux valeurs des deux résultats.</p>}
    <div className="comparison-grid">{([
      ['Visites combinées', combined], ['Visites séparées', separated],
    ] as const).map(([label, plan]) => <article key={label} aria-label={label}>
      <h3>{label}</h3>
      <p>{plan.route.length} {plan.route.length === 1 ? 'visite' : 'visites'} · Déficit de {shortage(plan)} {shortage(plan) === 1 ? 'unité' : 'unités'}</p>
      {plan.route.length === 0 ? <p>Tournée vide.</p> :
        <RouteOrder label={`Tournée : ${label}`} stops={plan.route.map(v => ({ id: v.id, name: v.hospitalId }))} />}
      <ResultIndicators result={plan.indicators} />
    </article>)}</div>
    <table><caption>Écarts reçus du backend</caption><thead><tr><th scope="col">Indicateur</th><th scope="col">Séparé − combiné</th></tr></thead><tbody>
      <tr><th scope="row">Distance</th><td>{signed(differences.distanceKm)} km</td></tr>
      <tr><th scope="row">Visites</th><td>{signed(differences.visits)}</td></tr>
      <tr><th scope="row">Coût total</th><td>{signed(differences.totalCost)} points</td></tr>
      <tr><th scope="row">Unités manquantes</th><td>{signed(differences.shortageUnits)} unités</td></tr>
    </tbody></table>
  </section>;
}
