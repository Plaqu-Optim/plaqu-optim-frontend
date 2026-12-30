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

function orderedGroups(stops: ReturnType<typeof readStop>[], transfers: TransferStep[] | undefined) {
  const groups = groupTransfersByStop(transfers);
  const byId = new Map(stops.filter(stop => stop.id).map(stop => [stop.id, stop]));
  // Sans identifiant partagé, conserver l’ordre reçu pour les passages répétés.
  for (const group of groups) {
    const stop = byId.get(group.visitId);
    if (stop && group.stop === '—') group.stop = stop.name;
    if (!group.visitId) {
      const matches = stops.filter(s => s.name === group.stop);
      if (matches.length === 1) group.visitId = matches[0].id;
    }
  }
  if (groups.every(group => group.visitId && byId.has(group.visitId))) {
    const order = new Map(stops.map((stop, i) => [stop.id, i]));
    groups.sort((a, b) => order.get(a.visitId)! - order.get(b.visitId)!);
  }
  return groups;
}

export function RouteDetails({ route, transfers }: RouteProps) {
  const stops = Array.isArray(route) ? route.map(readStop) : [];
  const groups = orderedGroups(stops, transfers);

  return <div className="route-details">
    <h3>Ordre de visite (tournée retournée)</h3>
    {stops.length === 0 ? <p className="muted">Aucune tournée retournée dans la réponse.</p> :
      <ol className="route-steps" aria-label="Ordre des arrêts de la tournée">
        {stops.map((stop, index) => (
          <li key={index} className="route-step">
            <span className="route-step-index">{index + 1}</span>
            <strong>{stop.name}</strong>
            {stop.id && <small>{stop.id}</small>}
            {index < stops.length - 1 && <span className="route-arrow" aria-hidden="true">→</span>}
          </li>
        ))}
      </ol>}
    <h3>Opérations et évolution de la charge par arrêt</h3>
    {groups.length === 0 && <p className="muted">Aucun transfert retourné dans la réponse.</p>}
    {groups.map((group, index) => {
      const label = group.visitId ?? String(index + 1);
      const values = loads(group);
      return <article className="stop-card" key={index}>
        <div className="panel-header">
          <h4>Visite {label} · {group.stop}</h4>
          <span className="badge">Charge véhicule : {group.loadTrace}</span>
        </div>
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
