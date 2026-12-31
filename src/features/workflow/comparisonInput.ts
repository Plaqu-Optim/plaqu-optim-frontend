import { referenceScenario } from '../../examples/referenceScenario';
import { validateScenario, type ScenarioInput } from '../../types/scenario';
import { validateScenarioJson } from './validation';

function expiresOn(date: string, days?: number) {
  if (days === undefined || !Number.isSafeInteger(days) || days < 0) return undefined;
  const end = new Date(date + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + days);
  return Number.isFinite(end.getTime()) ? end.toISOString().slice(0, 10) : undefined;
}

/** Le formulaire F6 conserve sa matrice. Seule la requête B7 est convertie. */
export function comparisonInput(text: string): ScenarioInput | undefined {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return undefined; }
  if (!validateScenario(raw).length) return raw as ScenarioInput;
  const { valid, scenario } = validateScenarioJson(text);
  if (!valid || !scenario || !scenario.date || !scenario.distances ||
      typeof scenario.distances !== 'object' || Array.isArray(scenario.distances)) return undefined;

  const { date, costParameters: costs } = scenario;
  const converted = {
    date, depot: scenario.depot, vehicleCapacity: scenario.vehicleCapacity,
    hospitals: scenario.hospitals?.map(id => ({ id })),
    lots: scenario.lots?.map(lot => ({
      id: lot.id, hospitalId: lot.hospital, category: lot.category,
      quantity: lot.quantity, expiresOn: expiresOn(date, lot.expiresInDays),
    })),
    demands: scenario.demands?.map(d => ({
      hospitalId: d.hospital, category: d.category, quantity: d.quantity,
    })),
    distances: Object.entries(scenario.distances).flatMap(([origin, row]) =>
      Object.entries(row).filter(([destination]) => origin !== destination)
        .map(([destination, km]) => ({ origin, destination, km }))),
    costParameters: {
      perKm: costs?.distanceCostPerKm, perShortage: costs?.shortagePenaltyPerUnit,
      perExpired: costs?.expirationPenaltyPerUnit,
    },
    searchParameters: { ...referenceScenario.searchParameters, ...scenario.searchParameters },
  };
  return validateScenario(converted).length ? undefined : converted as ScenarioInput;
}
