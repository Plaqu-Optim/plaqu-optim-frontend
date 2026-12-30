import './RouteDetails.css';

interface RouteOrderProps {
  stops: { name: string; id?: string }[];
  targets?: ReadonlyMap<number, string>;
  label: string;
}

export function RouteOrder({ stops, targets, label }: RouteOrderProps) {
  return <ol className="route-steps" aria-label={label}>
    {stops.map((stop, index) => {
      const target = targets?.get(index);
      const content = <>
        <span className="route-step-index">{index + 1}</span>
        <strong>{stop.name}</strong>
        {stop.id && <small>{stop.id}</small>}
      </>;
      return <li key={index} className="route-step">
        {target ? <a href={'#' + target} aria-label={`Voir l’arrêt ${index + 1} · ${stop.name}`}>{content}</a> : content}
        {index < stops.length - 1 && <span className="route-arrow" aria-hidden="true">→</span>}
      </li>;
    })}
  </ol>;
}
