import { useId } from 'react';
import { buildVisitLoads, readCapacity } from './vehicleLoadSeries';
import './VehicleLoadChart.css';

interface VehicleLoadChartProps {
  route?: unknown;
  transfers?: unknown;
  capacity?: unknown;
  depot?: string;
}

const PHASES = [
  { key: 'arrival', short: 'Arr.', label: 'Arrivée' },
  { key: 'afterDelivery', short: 'Dépôt', label: 'Après dépôt' },
  { key: 'departure', short: 'Collecte', label: 'Après collecte' },
] as const;

export function VehicleLoadChart({ route, transfers, capacity, depot }: VehicleLoadChartProps) {
  const titleId = useId();
  const chartId = useId();
  const visits = buildVisitLoads(route, transfers, depot);
  const limit = readCapacity(capacity);
  const points = visits.flatMap((visit, visitIndex) => PHASES.map((phase, phaseIndex) => ({
    visit, phase, value: visit[phase.key], index: visitIndex * 3 + phaseIndex,
  })));
  const known = points.flatMap(point => point.value === null ? [] : [point.value]);
  const missing = known.length < points.length;
  const exceeds = limit !== null && known.some(value => value > limit);
  const maximum = Math.max(1, limit ?? 0, ...known);
  const step = maximum <= 6 ? 1 : Math.ceil(maximum / 5);
  const upper = Math.ceil(maximum / step) * step;
  const ticks = Array.from({ length: Math.round(upper / step) + 1 }, (_, i) => i * step);
  const width = Math.max(620, visits.length * 196 + 110);
  const left = 48, right = width - 30, top = 38, bottom = 228;
  const slot = (right - left) / Math.max(points.length, 1);
  const x = (index: number) => left + slot * (index + 0.5);
  const y = (value: number) => bottom - (value / upper) * (bottom - top);
  // Une valeur inconnue coupe la courbe : pas d'interpolation trompeuse.
  const path = points.reduce((state, point) => point.value === null
    ? { ...state, previous: false }
    : { d: `${state.d} ${state.previous ? 'L' : 'M'} ${x(point.index)} ${y(point.value)}`, previous: true },
  { d: '', previous: false }).d;

  return <div className="vehicle-load-chart" aria-labelledby={titleId}>
    <div className="vehicle-load-header">
      <h3 id={titleId}>Charge du véhicule pendant la tournée</h3>
      {limit !== null && <span className="badge">Capacité Q : {limit} unités</span>}
    </div>
    {!visits.length ? <p className="muted">Aucune visite à représenter.</p>
      : !known.length ? <p className="muted">Aucune charge fournie pour les visites de cette tournée.</p>
      : <>
        <div className="vehicle-load-legend" aria-hidden="true">
          <span><i className="vehicle-load-key" /> Charge mesurée</span>
          {limit !== null && <span><i className="vehicle-capacity-key" /> Capacité maximale</span>}
        </div>
        <div className="vehicle-load-scroll" tabIndex={0} role="region" aria-label="Graphique défilable de la charge du véhicule">
          <svg role="img" aria-labelledby={chartId} viewBox={`0 0 ${width} 300`} width={width} height={300}>
            <title id={chartId}>Charge en unités, dans l'ordre des visites : arrivée, après dépôt, après collecte.</title>
            <text x={left} y={16} className="vehicle-load-axis-label">Unités</text>
            {ticks.map(tick => <g key={tick}>
              <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="vehicle-load-grid" />
              <text x={left - 9} y={y(tick) + 4} textAnchor="end" className="vehicle-load-axis-label">{tick}</text>
            </g>)}
            {limit !== null && <line data-testid="vehicle-capacity-line" x1={left} x2={right} y1={y(limit)} y2={y(limit)} className="vehicle-capacity-line" />}
            {visits.map((visit, index) => <g key={visit.position}>
              {index > 0 && <line x1={left + slot * index * 3} x2={left + slot * index * 3} y1={top} y2={bottom + 28} className="vehicle-load-divider" />}
              <text x={x(index * 3 + 1)} y={bottom + 48} textAnchor="middle" className="vehicle-load-visit-label">
                {visit.hospital.length > 20 ? `${visit.hospital.slice(0, 18)}…` : visit.hospital} · #{visit.position}
              </text>
              {visit.visitId && <text x={x(index * 3 + 1)} y={bottom + 65} textAnchor="middle" className="vehicle-load-axis-label">
                {visit.visitId.length > 24 ? `${visit.visitId.slice(0, 22)}…` : visit.visitId}
              </text>}
            </g>)}
            <path d={path} className="vehicle-load-path" />
            {points.map(point => <g key={point.index}>
              {point.value !== null && <>
                <circle cx={x(point.index)} cy={y(point.value)} r={4.5} className={limit !== null && point.value > limit ? 'vehicle-load-point vehicle-load-overflow' : 'vehicle-load-point'}>
                  <title>{point.visit.hospital} · visite {point.visit.position} · {point.phase.label} : {point.value} unités</title>
                </circle>
                <text x={x(point.index)} y={y(point.value) - 10} textAnchor="middle" className="vehicle-load-value">{point.value}</text>
              </>}
              {point.value === null && <text x={x(point.index)} y={bottom - 8} textAnchor="middle" className="vehicle-load-axis-label">—</text>}
              <text x={x(point.index)} y={bottom + 20} textAnchor="middle" className="vehicle-load-axis-label">{point.phase.short}</text>
            </g>)}
          </svg>
        </div>
        <ul className="sr-only" aria-label="Charges détaillées par visite">
          {visits.map(visit => <li key={visit.position}>
            Visite {visit.position} à {visit.hospital}{visit.visitId ? ` (${visit.visitId})` : ''} :{' '}
            {PHASES.map(phase => `${phase.label} ${visit[phase.key] ?? 'non fournie'}`).join(' ; ')}.
          </li>)}
        </ul>
        {missing && <p className="muted small-note">Les valeurs non fournies sont indiquées par un tiret et interrompent la courbe.</p>}
        {limit === null && <p className="muted small-note">Capacité non fournie : la ligne de référence n'est pas affichée.</p>}
        {exceeds && <p className="notice notice-warning" role="status">Une charge retournée dépasse la capacité Q. Vérifiez le résultat du moteur.</p>}
      </>}
  </div>;
}
