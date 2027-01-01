/** Contrat de scénario proposé selon le cahier des charges. */
export const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'] as const;
export type Category = typeof BLOOD_GROUPS[number] | 'X' | 'Y';
export const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && ([...BLOOD_GROUPS, 'X', 'Y'] as readonly string[]).includes(value);

export interface ScenarioInput {
  date: string;
  hospitals: Array<{ id: string; name?: string }>;
  lots: Array<{ id: string; hospitalId: string; category: Category; quantity: number; expiresOn: string }>;
  demands: Array<{ hospitalId: string; category: Category; quantity: number }>;
  depot: string;
  distances: Array<{ origin: string; destination: string; km: number | null }>;
  forbiddenLinks?: Array<{ origin: string; destination: string }>;
  vehicleCapacity: number;
  costParameters: { perKm: number; perShortage: number; perExpired: number };
  searchParameters: { maxIterations: number; maxWithoutImprovement: number; tabuTenure: number };
}

function validDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateScenario(value: unknown): string[] {
  const errors: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['Le JSON doit contenir un objet scénario.'];
  const data = value as Record<string, unknown>;
  const required = ['date', 'hospitals', 'lots', 'demands', 'depot', 'distances', 'vehicleCapacity', 'costParameters', 'searchParameters'];
  const allowed = [...required, 'forbiddenLinks'];
  for (const key of required) if (!(key in data)) errors.push(`Champ obligatoire manquant : ${key}.`);
  for (const key of Object.keys(data)) if (!allowed.includes(key)) errors.push(`Champ inconnu : ${key}.`);
  if (!validDate(data.date)) errors.push('date doit être une date valide au format AAAA-MM-JJ.');
  if (typeof data.depot !== 'string' || !data.depot.trim()) errors.push('depot doit être un identifiant non vide.');
  if (!Number.isInteger(data.vehicleCapacity) || Number(data.vehicleCapacity) <= 0) errors.push('vehicleCapacity doit être un entier strictement positif.');

  const array = (key: string): Record<string, unknown>[] => {
    const raw = data[key];
    if (!Array.isArray(raw)) { errors.push(`${key} doit être une liste.`); return []; }
    return raw.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item));
  };
  const hospitals = array('hospitals');
  if (hospitals.length === 0) errors.push('Ajoute au moins un hôpital au scénario.');
  const hospitalIds = hospitals.map((item) => item.id);
  if (hospitals.some((item) => typeof item.id !== 'string' || !item.id.trim())) errors.push('Chaque hôpital doit avoir un id non vide.');
  if (new Set(hospitalIds).size !== hospitalIds.length) errors.push('Les identifiants des hôpitaux doivent être uniques.');
  if (hospitalIds.includes(data.depot)) errors.push('L’identifiant du dépôt doit être distinct des hôpitaux.');

  const lots = array('lots');
  const lotIds = lots.map((item) => item.id);
  if (lots.some((item) => typeof item.id !== 'string' || typeof item.hospitalId !== 'string' || !isCategory(item.category) || !Number.isInteger(item.quantity) || Number(item.quantity) < 0 || !validDate(item.expiresOn))) errors.push('Chaque lot doit avoir un id, un hôpital, un groupe sanguin valide, une quantité entière positive ou nulle et une date expiresOn AAAA-MM-JJ valide.');
  if (new Set(lotIds).size !== lotIds.length) errors.push('Les identifiants des lots doivent être uniques.');
  if (lots.some((item) => !hospitalIds.includes(item.hospitalId))) errors.push('Chaque lot doit référencer un hôpital déclaré.');

  const demands = array('demands');
  if (demands.some((item) => typeof item.hospitalId !== 'string' || !isCategory(item.category) || !Number.isInteger(item.quantity) || Number(item.quantity) < 0)) errors.push('Chaque demande doit avoir un hôpital, un groupe sanguin valide et une quantité entière positive ou nulle.');
  if (demands.some((item) => !hospitalIds.includes(item.hospitalId))) errors.push('Chaque demande doit référencer un hôpital déclaré.');

  const distances = array('distances');
  const nodes = [...hospitalIds, data.depot];
  if (distances.some((item) => typeof item.origin !== 'string' || typeof item.destination !== 'string' || !nodes.includes(item.origin) || !nodes.includes(item.destination) || item.origin === item.destination || (item.km !== null && (!Number.isFinite(item.km) || Number(item.km) < 0)))) errors.push('Chaque distance doit relier deux arrêts distincts déclarés et être un nombre positif, nul ou null (liaison interdite).');
  const links = 'forbiddenLinks' in data ? array('forbiddenLinks') : [];
  if (links.some((item) => typeof item.origin !== 'string' || typeof item.destination !== 'string' || !nodes.includes(item.origin) || !nodes.includes(item.destination) || item.origin === item.destination)) errors.push('Chaque liaison interdite doit relier deux arrêts distincts déclarés.');
  const keys = (items: Record<string, unknown>[]) => items.map((item) => `${item.origin}->${item.destination}`);
  const distanceKeys = keys(distances);
  const forbiddenKeys = keys(links);
  if (new Set(distanceKeys).size !== distanceKeys.length || new Set(forbiddenKeys).size !== forbiddenKeys.length || distanceKeys.some((key) => forbiddenKeys.includes(key))) errors.push('Une liaison ne peut pas être dupliquée ni à la fois interdite et distancée.');
  const costs = data.costParameters;
  if (!costs || typeof costs !== 'object' || Array.isArray(costs)) errors.push('costParameters doit être un objet.');
  else {
    const values = costs as Record<string, unknown>;
    for (const key of ['perKm', 'perShortage', 'perExpired']) if (!Number.isFinite(values[key]) || Number(values[key]) < 0) errors.push(`costParameters.${key} doit être un nombre positif ou nul.`);
  }
  const search = data.searchParameters;
  if (!search || typeof search !== 'object' || Array.isArray(search)) errors.push('searchParameters doit être un objet.');
  else {
    const values = search as Record<string, unknown>;
    for (const key of ['maxIterations', 'maxWithoutImprovement', 'tabuTenure']) if (!Number.isInteger(values[key]) || Number(values[key]) < 1) errors.push(`searchParameters.${key} doit être un entier strictement positif.`);
  }
  return errors;
}
