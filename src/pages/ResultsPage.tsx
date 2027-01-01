import { RouteDetails } from '../components/RouteDetails';
import { referenceTransfers } from '../examples/referenceTransfers';
import { useState } from 'react';
import { CostConsistencyWarning, ResultIndicators } from '../components/ResultIndicators';
import { referenceIndicators } from '../examples/referenceIndicators';
import type { CostBreakdown, OptimizationResponse } from '../types/optimization';
import type { ResultIndicators as F5Indicators } from '../types/results';
import { ShortageTable } from '../features/shortages/ShortageTable';
import {
  extractGlobalDiagnostics,
  normalizeShortagesFromResponse,
} from '../features/shortages/shortageUtils';
import { REFERENCE_PLAN_BENCHMARK } from '../features/workflow/referenceScenarios';
import { computeSharingSavings } from '../features/workflow/resultUtils';

export interface ResultsPageProps {
  result?: OptimizationResponse | F5Indicators | null;
  apiResult?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Reconnaît uniquement une présentation F5 complète, sans convertir les champs API. */
function isF5Indicators(value: unknown): value is F5Indicators {
  if (!isRecord(value) || value.route !== undefined || value.transfers !== undefined) return false;
  const cost = value.costBreakdown;
  const greedy = value.initialGreedy;
  return isRecord(cost) &&
    [cost.transport, cost.shortage, cost.expiration, cost.total,
      value.distanceKm, value.runtimeMs, value.expiredUnits].every(isFiniteNumber) &&
    (greedy === undefined || (isRecord(greedy) && isFiniteNumber(greedy.totalCost))) &&
    Array.isArray(value.remainingShortages) &&
    value.remainingShortages.every(item => isRecord(item) &&
      typeof item.hospitalId === 'string' && typeof item.category === 'string' &&
      isFiniteNumber(item.quantity));
}

const metricFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function formatMaybeNumber(value: unknown, suffix = ''): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${metricFormat.format(value)}${suffix}`;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function getInitialGreedyCost(value: unknown): number | undefined {
  if (!value || typeof value !== 'object' || !('totalCost' in value)) return undefined;
  return isFiniteNumber(value.totalCost) ? value.totalCost : undefined;
}

function renderCostCards(cost: CostBreakdown | undefined, initialGreedy: unknown) {
  const savings = computeSharingSavings(cost);
  const greedyCost = getInitialGreedyCost(initialGreedy);
  const { travelCost, shortagePenalty, expirationPenalty, totalCost } = cost ?? {};

  return (<>
    {isFiniteNumber(travelCost) && isFiniteNumber(shortagePenalty) &&
      isFiniteNumber(expirationPenalty) && isFiniteNumber(totalCost) && (
      <CostConsistencyWarning total={totalCost} components={[travelCost, shortagePenalty, expirationPenalty]} provisional />
    )}
    <dl className="kpi-grid">
      <div className="kpi-card">
        <dt>Distance totale</dt>
        <dd>{formatMaybeNumber(cost?.totalDistanceKm, ' km')}</dd>
      </div>
      <div className="kpi-card">
        <dt>Coût de trajet</dt>
        <dd>{formatMaybeNumber(travelCost, ' pts')}</dd>
      </div>
      <div className="kpi-card">
        <dt>Pénalité déficit</dt>
        <dd>{formatMaybeNumber(cost?.shortagePenalty, ' pts')}</dd>
      </div>
      <div className="kpi-card">
        <dt>Pénalité péremption</dt>
        <dd>{formatMaybeNumber(cost?.expirationPenalty, ' pts')}</dd>
      </div>
      <div className="kpi-card kpi-total">
        <dt>Coût total</dt>
        <dd>{formatMaybeNumber(cost?.totalCost, ' pts')}</dd>
      </div>
      {isFiniteNumber(cost?.withoutSharingCost) && (
        <div className="kpi-card">
          <dt>Sans partage</dt>
          <dd>{formatMaybeNumber(cost.withoutSharingCost, ' pts')}</dd>
        </div>
      )}
      {savings !== undefined && (
        <div className="kpi-card">
          <dt>Gain du partage</dt>
          <dd>{formatMaybeNumber(savings, ' pts')}</dd>
        </div>
      )}
      {isFiniteNumber(cost?.distanceKm) && (
        <div className="kpi-card"><dt>Distance (distanceKm)</dt><dd>{formatMaybeNumber(cost.distanceKm, ' km')}</dd></div>
      )}
      {isFiniteNumber(cost?.distanceCost) && (
        <div className="kpi-card"><dt>Coût distance (distanceCost)</dt><dd>{formatMaybeNumber(cost.distanceCost, ' pts')}</dd></div>
      )}
      {greedyCost !== undefined && (
        <div className="kpi-card"><dt>Coût du glouton initial</dt><dd>{formatMaybeNumber(greedyCost, ' pts')}</dd></div>
      )}
    </dl>
  </>);
}

function ReferenceBenchmarkSection() {
  return (
    <section aria-labelledby="benchmark-heading" className="panel-subtle">
      <h3 id="benchmark-heading">
        Repère documenté — non calculé par le moteur
      </h3>
      <p className="muted">
        Valeurs de référence issues de <code>docs/architecture.md</code> pour vérification
        manuelle du {REFERENCE_PLAN_BENCHMARK.label}. Le moteur peut retourner une autre
        solution réalisable ; il ne doit pas être forcé à reproduire ce plan.
      </p>
      <ul className="benchmark-list">
        <li>Tournée imposée : <strong>{REFERENCE_PLAN_BENCHMARK.route.join(' → ')}</strong></li>
        <li>Capacité véhicule : <strong>{REFERENCE_PLAN_BENCHMARK.vehicleCapacity}</strong></li>
        <li>Charge chez B : <strong>4 → 0 → 3</strong></li>
        <li>
          Distance : <strong>{REFERENCE_PLAN_BENCHMARK.totalDistanceKm} km</strong>
          {' · '}Coût :{' '}
          <strong>
            {REFERENCE_PLAN_BENCHMARK.travelCost} + {REFERENCE_PLAN_BENCHMARK.shortagePenalty} +{' '}
            {REFERENCE_PLAN_BENCHMARK.expirationPenalty} = {REFERENCE_PLAN_BENCHMARK.totalCost} pts
          </strong>
          {' · '}Sans partage : <strong>{REFERENCE_PLAN_BENCHMARK.withoutSharingCost} pts</strong>
        </li>
      </ul>
    </section>
  );
}

export default function ResultsPage({ result = null, apiResult }: ResultsPageProps) {
  const [showExample, setShowExample] = useState(false);
  if (isF5Indicators(result)) return <ResultIndicators result={result} />;
  if (!result && apiResult !== undefined) {
    return <section>
      <h2>Réponse du calcul</h2>
      <p>Résultat reçu depuis l’API.</p>
      <pre className="api-result">{JSON.stringify(apiResult, null, 2)}</pre>
    </section>;
  }
  if (!result) {
    return (
      <div className="stack">
        <section aria-labelledby="results-heading">
          <h2 id="results-heading">Résultats</h2>
          <p>
            Aucun calcul exécuté. Lancez un scénario depuis l’onglet <strong>Scénario</strong>{' '}
            pour afficher la tournée, les opérations, les charges véhicule, les indicateurs et
            les besoins non couverts retournés par le backend.
          </p>
        </section>

        <section>
          <button type="button" onClick={() => setShowExample(value => !value)}>
            {showExample ? 'Masquer' : 'Afficher'} l’exemple de référence
          </button>
        </section>
        {showExample && <>
          <p className="notice">Exemple pédagogique du plan imposé A–B–C. Ce résultat ne provient pas d’un calcul API ; le temps affiché est une valeur illustrative nulle.</p>
          <section><RouteDetails route={REFERENCE_PLAN_BENCHMARK.route} transfers={referenceTransfers} /></section>
          <ResultIndicators result={referenceIndicators} />
        </>}
        {!showExample && <ReferenceBenchmarkSection />}

        <ShortageTable shortages={null} hasData={false} />
      </div>
    );
  }

  const rawResult = result;
  result = displayResult(rawResult);
  const shortageInfo = normalizeShortagesFromResponse(result);
  const globalDiagnostics = extractGlobalDiagnostics(result);
  const isExample = result.isExample || result.mode === 'reference';

  return (
    <div className="stack">
      <section aria-labelledby="results-heading">
        <div className="panel-header">
          <h2 id="results-heading">Résultats</h2>
          <span className={isExample ? 'badge badge-warning' : 'badge badge-success'}>
            {isExample
              ? 'Exemple de développement (non issu du moteur)'
              : 'Réponse réelle de l’API'}
          </span>
        </div>

        <p className="muted">
          Mesures arrondies à deux décimales au maximum.
          {typeof result.runtimeMs === 'number' && Number.isFinite(result.runtimeMs)
            ? ` Temps d’exécution : ${metricFormat.format(result.runtimeMs)} ms.`
            : ''}
        </p>

        <h3>Indicateurs d’optimisation et coûts</h3>
        {renderCostCards(result.costBreakdown, result.initialGreedy)}

        {result.expiredUnits !== undefined && (
          <p className="small-note">
            <strong>Unités périmées :</strong>{' '}
            {typeof result.expiredUnits === 'number'
              ? result.expiredUnits
              : JSON.stringify(result.expiredUnits)}
          </p>
        )}

        <RouteDetails route={result.route} transfers={result.transfers} />

        <details className="raw-json">
          <summary>Voir la réponse JSON brute de l’API</summary>
          <pre className="api-result">{JSON.stringify(rawResult, null, 2)}</pre>
        </details>
      </section>

      <ShortageTable
        shortages={shortageInfo.shortages}
        hasData={shortageInfo.isPresent}
        globalDiagnostics={globalDiagnostics}
        ignoredEntriesCount={shortageInfo.ignoredCount}
      />

    </div>
  );
}

/** Traduire les mesures B2 pour F4, F5 et F8 sans modifier le JSON reçu. */
function displayResult(input: OptimizationResponse): OptimizationResponse {
  const cost = input.costBreakdown;
  if (typeof input.mode !== 'string' || !cost || !isFiniteNumber(cost.total)) return input;
  return {
    ...input,
    route: Array.isArray(input.route) ? input.route.map(stop => isRecord(stop) ? {
      ...stop,
      loadArrival: stop.loadOnArrival ?? stop.loadArrival,
      loadDeparture: stop.loadAfterCollection ?? stop.loadDeparture,
    } : stop) : input.route,
    costBreakdown: {
      ...cost,
      totalDistanceKm: input.distanceKm,
      travelCost: cost.transport,
      shortagePenalty: cost.shortage,
      expirationPenalty: cost.expiration,
      totalCost: cost.total,
    },
  };
}
