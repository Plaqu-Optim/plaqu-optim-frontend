import { BLOOD_GROUPS } from '../../types/scenario';

interface Props {
  current: string;
  requested?: readonly unknown[];
}

/** Conserver la valeur importée, même si aucune demande ne la propose. */
export function GroupOptions({ current, requested }: Props) {
  const groups: string[] = requested
    ? BLOOD_GROUPS.filter(group => requested.includes(group))
    : [...BLOOD_GROUPS];
  if (!groups.includes(current)) groups.unshift(current);
  return <>{groups.map(group => {
    const legacy = group === 'X' || group === 'Y';
    const unmatched = requested && !requested.includes(group);
    return <option key={group} value={group}>
      {group}{legacy ? ' (ancien scénario)' : ''}{unmatched ? ' (aucune demande compatible)' : ''}
    </option>;
  })}</>;
}
