import { useId } from 'react';
import { visitMeasurements, visitOperations } from '../features/workflow/visitOperations';
import { groupTransfersByStop, type StopOperationsGroup } from '../features/workflow/resultUtils';
import type { TransferStep } from '../types/optimization';
import './RouteDetails.css';

function readStop(stop: unknown) {
  if (typeof stop === 'string') return { name: stop };
  if (!stop || typeof stop !== 'object') return { name: '—' };
  const row = stop as Record<string, unknown>;
  const hospital = row.hospitalId ?? row.hospital;
  const id = row.visitId ?? (hospital ? row.id : undefined);
  return {
    name: String(hospital ?? row.node ?? row.id ?? '—'),
    id: typeof id === 'string' ? id : undefined,
  };
}

function visitKind({ operations }: StopOperationsGroup) {
  const deliveries = operations.filter(op => /^(livraison|dépôt|delivery|dropoff)$/i.test(op.action)).length;
  const pickups = operations.filter(op => /^(collecte|pickup)$/i.test(op.action)).length;
  if (deliveries + pickups !== operations.length) return 'Opérations partiellement renseignées';
  if (deliveries && pickups) return 'Livraison et collecte';
  return deliveries ? 'Livraison seule' : 'Collecte seule';
}

function loads({ operations }: StopOperationsGroup) {
  const first = operations[0];
  const last = operations[operations.length - 1];
  const arrival = first.loadBefore;
  const departure = last.loadAfter ?? last.vehicleLoad;
  // Les livraisons précèdent les collectes. Aucune charge n’est déduite des quantités.
  const pickup = operations.findIndex(op => /^(collecte|pickup)$/i.test(op.action));
  const deliveries = pickup < 0 ? operations : operations.slice(0, pickup);
  const delivery = deliveries[deliveries.length - 1];
  const afterDelivery = deliveries.every(op => /^(livraison|dépôt|delivery|dropoff)$/i.test(op.action))
    ? delivery?.loadAfter ?? delivery?.vehicleLoad ?? (pickup >= 0 ? operations[pickup].loadBefore : undefined)
    : undefined;
  return [arrival, afterDelivery, departure];
}

interface RouteProps {
  route?: readonly unknown[];
  transfers?: TransferStep[];
}

function uniquePositions(keys: (string | undefined)[]) {
  const positions = new Map<string, number>();
  keys.forEach((key, i) => {
    if (key && key !== '—') positions.set(key, positions.has(key) ? -1 : i);
  });
  return positions;
}

function orderedGroups(stops: ReturnType<typeof readStop>[], transfers: TransferStep[] | undefined) {
  const groups = groupTransfersByStop(transfers);
  const byId = uniquePositions(stops.map(s => s.id));
  const byName = uniquePositions(stops.map(s => s.name));
  const operations = uniquePositions(groups.map(g => g.stop));
  // Un nom seul ne suffit pas pour rattacher deux passages au même hôpital.
  const visits = groups.map(group => {
    let index = group.visitId ? byId.get(group.visitId) ?? -1 : -1;
    if (index < 0 && (operations.get(group.stop) ?? -1) >= 0) {
      const candidate = byName.get(group.stop) ?? -1;
      if (!group.visitId || !stops[candidate]?.id) index = candidate;
    }
    const stop = stops[index];
    return {
      ...group,
      index,
      stop: group.stop === '—' && stop ? stop.name : group.stop,
      visitId: group.visitId ?? stop?.id,
    };
  });
  if (visits.every(v => v.index >= 0)) visits.sort((a, b) => a.index - b.index);
  return visits;
}

export function RouteDetails({ route, transfers }: RouteProps) {
  const prefix = useId();
  const stops = Array.isArray(route) ? route.map(readStop) : [];
  const groups = orderedGroups(stops, visitOperations(Array.isArray(route) ? route : [], transfers));
  const targets = new Map(groups.map((group, i) => [group.index, prefix + '-visit-' + i]));

  return <div className="route-details">
    <h3>Ordre de visite (tournée retournée)</h3>
    {stops.length === 0 ? <p className="muted">Aucune tournée retournée dans la réponse.</p> :
      <ol className="route-steps" aria-label="Ordre des arrêts de la tournée">
        {stops.map((stop, index) => {
          const target = targets.get(index);
          const content = <>
            <span className="route-step-index">{index + 1}</span>
            <strong>{stop.name}</strong>
            {stop.id && <small>{stop.id}</small>}
          </>;
          return (
          <li key={index} className="route-step">
            {target ? <a href={'#' + target} aria-label={`Voir l’arrêt ${index + 1} · ${stop.name}`}>{content}</a> : content}
            {index < stops.length - 1 && <span className="route-arrow" aria-hidden="true">→</span>}
          </li>
        );})}
      </ol>}
    <h3>Opérations et évolution de la charge par arrêt</h3>
    {groups.length === 0 && <p className="muted">Aucun transfert retourné dans la réponse.</p>}
    {groups.map((group, index) => {
      const label = group.visitId ?? String((group.index >= 0 ? group.index : index) + 1);
      const measured = visitMeasurements(route?.[group.index]);
      const values = loads(group).map((value, i) => measured[i] ?? value);
      const id = prefix + '-visit-' + index;
      return <article className="stop-card" key={index} id={id} tabIndex={-1} aria-labelledby={id + '-title'}>
        <div className="panel-header">
          <h4 id={id + '-title'}>Visite {label} · {group.stop}</h4>
          <span className="badge">Charge véhicule : {group.loadTrace}</span>
        </div>
        <strong>{visitKind(group)}</strong>
        <dl className="visit-loads">
          {['Arrivée', 'Après livraison', 'Départ'].map((phase, i) =>
            <div key={phase}><dt>{phase}</dt><dd>{values[i] ?? '—'}</dd></div>)}
        </dl>
        <ul className="visit-operations">
          {group.operations.map(op => (
            <li key={op.rawIndex}>
              <strong>{op.action}</strong>
              <span>Lot {op.lotId ?? '—'}</span>
              <span>Catégorie {op.category}</span>
              <strong>{op.quantity ?? '—'} {op.quantity === 1 ? 'unité' : 'unités'}</strong>
              <span>Charge : {op.loadBefore ?? '—'} → {op.loadAfter ?? op.vehicleLoad ?? '—'}</span>
            </li>
          ))}
        </ul>
      </article>;
    })}
  </div>;
}
