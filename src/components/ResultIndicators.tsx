import { useId } from 'react';
import type { ResultIndicators as Indicators } from '../types/results';

const number = (value: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);

export function ResultIndicators({ result }: { result: Indicators }) {
  const titleId = useId();
  const cost = result.costBreakdown;
  const sum = cost.transport + cost.shortage + cost.expiration;
  const mismatch = Math.abs(sum - cost.total) > 0.000001 * Math.max(1, Math.abs(sum), Math.abs(cost.total));
  return <section aria-labelledby={titleId}>
    <h2 id={titleId}>Indicateurs du résultat</h2>
    {mismatch && <p role="alert">Le coût total reçu ne correspond pas à la somme des trois composantes.</p>}
    <dl className="metrics">
      <div><dt>Coût total</dt><dd>{number(cost.total)} points</dd></div>
      <div><dt>Transport</dt><dd>{number(cost.transport)} points</dd></div>
      <div><dt>Pénurie</dt><dd>{number(cost.shortage)} points</dd></div>
      <div><dt>Péremption</dt><dd>{number(cost.expiration)} points</dd></div>
      <div><dt>Distance</dt><dd>{number(result.distanceKm)} km</dd></div>
      <div><dt>Temps de calcul</dt><dd>{number(result.runtimeMs)} ms</dd></div>
      <div><dt>Unités périmées</dt><dd>{number(result.expiredUnits)}</dd></div>
      {result.initialGreedy && <div><dt>Coût du glouton initial</dt><dd>{number(result.initialGreedy.totalCost)} points</dd></div>}
    </dl>
    <h3>Déficits restants par hôpital et catégorie</h3>
    {result.remainingShortages.length === 0 ? <p>Aucun déficit restant.</p> :
      <table><caption>Quantités manquantes (unités)</caption><thead><tr><th scope="col">Hôpital</th><th scope="col">Catégorie</th><th scope="col">Quantité</th></tr></thead>
      <tbody>{result.remainingShortages.map(item => <tr key={`${item.hospitalId}:${item.category}`}><th scope="row">{item.hospitalId}</th><td>{item.category}</td><td>{number(item.quantity)}</td></tr>)}</tbody></table>}
  </section>;
}
