import type { ScenarioRequest } from '../../types/optimization';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  scenario?: ScenarioRequest;
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateDistances(distances: unknown, errors: string[]): void {
  if (distances === undefined || distances === null) return;
  if (!Array.isArray(distances)) {
    errors.push('Le champ "distances" doit être une liste d’objets { origin, destination, km }.');
    return;
  }
  distances.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`distances[${index}] doit être un objet.`);
      return;
    }
    const { origin, destination, km } = entry as Record<string, unknown>;
    if (typeof origin !== 'string' || !origin.trim()) {
      errors.push(`distances[${index}].origin doit être une chaîne non vide.`);
    }
    if (typeof destination !== 'string' || !destination.trim()) {
      errors.push(`distances[${index}].destination doit être une chaîne non vide.`);
    }
    if (km !== null && !isFiniteNonNegative(km)) {
      errors.push(`Distance invalide à distances[${index}] (nombre >= 0 ou null attendu).`);
    }
  });
}

/**
 * Validation client-side préalable (F6) avant envoi à POST /optimize.
 * Vérifie aussi les entrées incomplètes (hôpitaux vides/doublons, champs manquants
 * sur lots/demandes, références d'hôpitaux inconnues).
 */
export function validateScenarioJson(rawText: string): ValidationResult {
  const errors: string[] = [];

  if (!rawText.trim()) {
    return { valid: false, errors: ['Veuillez saisir ou charger un scénario JSON avant de lancer le calcul.'] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'syntaxe incorrecte';
    return { valid: false, errors: [`JSON invalide : ${detail}.`] };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Le scénario doit être un objet JSON.'] };
  }

  const scenario = parsed as ScenarioRequest;
  const knownHospitalIds = new Set<string>();
  let allHospitalsAreStrings = true;

  if (scenario.depot !== undefined && !isNonEmptyString(scenario.depot)) {
    errors.push('Le champ "depot" doit être un identifiant non vide.');
  }

  if (!Array.isArray(scenario.hospitals) || scenario.hospitals.length === 0) {
    errors.push('Le champ "hospitals" doit être un tableau non vide.');
  } else {
    scenario.hospitals.forEach((h, index) => {
      if (typeof h === 'string') {
        const trimmed = h.trim();
        if (!trimmed) {
          errors.push(`L’hôpital #${index + 1} ne peut pas être vide.`);
        } else if (knownHospitalIds.has(trimmed)) {
          errors.push(`L’hôpital "${trimmed}" est dupliqué dans "hospitals".`);
        } else {
          knownHospitalIds.add(trimmed);
        }
      } else if (h && typeof h === 'object' && !Array.isArray(h)) {
        allHospitalsAreStrings = false;
        const id = (h as Record<string, unknown>).id;
        if (isNonEmptyString(id)) knownHospitalIds.add(id.trim());
      } else {
        allHospitalsAreStrings = false;
        errors.push(`L’hôpital #${index + 1} doit être un identifiant texte ou un objet.`);
      }
    });
  }

  if (!isFinitePositive(scenario.vehicleCapacity)) {
    errors.push('Le champ "vehicleCapacity" doit être un nombre strictement positif (> 0).');
  }

  if (scenario.lots !== undefined && !Array.isArray(scenario.lots)) {
    errors.push('Le champ "lots" doit être un tableau.');
  }

  if (scenario.demands !== undefined && !Array.isArray(scenario.demands)) {
    errors.push('Le champ "demands" doit être un tableau.');
  }

  if (Array.isArray(scenario.lots)) {
    scenario.lots.forEach((lot, index) => {
      if (!lot || typeof lot !== 'object' || Array.isArray(lot)) {
        errors.push(`Le lot #${index + 1} doit être un objet.`);
        return;
      }
      const record = lot as Record<string, unknown>;
      if (record.hospital !== undefined && !isNonEmptyString(record.hospital)) {
        errors.push(`Le lot #${index + 1} doit préciser un hôpital non vide.`);
      } else if (
        allHospitalsAreStrings &&
        knownHospitalIds.size > 0 &&
        typeof record.hospital === 'string' &&
        !knownHospitalIds.has(record.hospital.trim())
      ) {
        errors.push(`Le lot #${index + 1} référence un hôpital inconnu : "${record.hospital}".`);
      }
      if (record.category !== undefined && !isNonEmptyString(record.category)) {
        errors.push(`Le lot #${index + 1} doit préciser une catégorie non vide.`);
      }
      if (record.quantity !== undefined && !isFiniteNonNegative(record.quantity)) {
        errors.push(`La quantité du lot #${index + 1} doit être un nombre >= 0.`);
      }
      if (record.expiresInDays !== undefined && !isFiniteNonNegative(record.expiresInDays)) {
        errors.push(`Le délai de péremption du lot #${index + 1} doit être un nombre >= 0.`);
      }
    });
  }

  if (Array.isArray(scenario.demands)) {
    scenario.demands.forEach((demand, index) => {
      if (!demand || typeof demand !== 'object' || Array.isArray(demand)) {
        errors.push(`La demande #${index + 1} doit être un objet.`);
        return;
      }
      const record = demand as Record<string, unknown>;
      if (record.hospital !== undefined && !isNonEmptyString(record.hospital)) {
        errors.push(`La demande #${index + 1} doit préciser un hôpital non vide.`);
      } else if (
        allHospitalsAreStrings &&
        knownHospitalIds.size > 0 &&
        typeof record.hospital === 'string' &&
        !knownHospitalIds.has(record.hospital.trim())
      ) {
        errors.push(`La demande #${index + 1} référence un hôpital inconnu : "${record.hospital}".`);
      }
      if (record.category !== undefined && !isNonEmptyString(record.category)) {
        errors.push(`La demande #${index + 1} doit préciser une catégorie non vide.`);
      }
      if (record.quantity !== undefined && !isFiniteNonNegative(record.quantity)) {
        errors.push(`La quantité de la demande #${index + 1} doit être un nombre >= 0.`);
      }
    });
  }

  validateDistances(scenario.distances, errors);

  if (scenario.costParameters !== undefined) {
    if (!scenario.costParameters || typeof scenario.costParameters !== 'object' || Array.isArray(scenario.costParameters)) {
      errors.push('Le champ "costParameters" doit être un objet.');
    } else {
      for (const [key, value] of Object.entries(scenario.costParameters)) {
        if (typeof value === 'number' && (!Number.isFinite(value) || value < 0)) {
          errors.push(`Le paramètre de coût "${key}" doit être un nombre >= 0.`);
        }
      }
    }
  }

  if (scenario.searchParameters !== undefined) {
    if (!scenario.searchParameters || typeof scenario.searchParameters !== 'object' || Array.isArray(scenario.searchParameters)) {
      errors.push('Le champ "searchParameters" doit être un objet.');
    } else {
      const maxIter = scenario.searchParameters.maxIterations;
      if (maxIter !== undefined && !isFinitePositive(maxIter)) {
        errors.push('Le paramètre "searchParameters.maxIterations" doit être un nombre > 0.');
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors: [], scenario };
}
