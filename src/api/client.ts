import type { OptimizationResponse, ScenarioRequest } from '../types/optimization';
import type { ScenarioInput } from '../types/scenario';

const rawApiUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
    ? import.meta.env.VITE_API_URL
    : import.meta.env?.DEV ? '' : 'http://localhost:8000';

export const API_URL = rawApiUrl.replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'plaqu_optim_access_token';
type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function getStoredToken(): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota/security errors in restricted environments.
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function notifyUnauthorized(): void {
  setStoredToken(null);
  unauthorizedListeners.forEach((listener) => listener());
}

export type ApiErrorKind = 'network' | 'http' | 'invalid_json' | 'invalid_response';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly detail?: string;

  constructor(message: string, kind: ApiErrorKind, status?: number, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

export interface ApiCallOptions {
  baseUrl?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

async function readErrorDetail(response: Response): Promise<string | undefined> {
  try {
    const text = await response.text();
    if (!text.trim()) return undefined;
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (typeof parsed.detail === 'string') return parsed.detail;
      if (parsed.detail !== undefined) return JSON.stringify(parsed.detail);
      if (typeof parsed.message === 'string') return parsed.message;
    } catch {
      return text.trim().slice(0, 300);
    }
    return text.trim().slice(0, 300);
  } catch {
    return undefined;
  }
}

export async function getHealth(options: ApiCallOptions = {}): Promise<{ status: string }> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/health`, { signal: options.signal });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Impossible de joindre l’API (${baseUrl}/health) : ${message}`, 'network');
  }

  if (!response.ok) {
    if (response.status === 401) notifyUnauthorized();
    const detail = await readErrorDetail(response);
    throw new ApiError(
      `API indisponible (${response.status})${detail ? ` : ${detail}` : ''}`,
      'http',
      response.status,
      detail,
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('Réponse /health invalide (JSON attendu).', 'invalid_json', response.status);
  }

  if (!data || typeof data !== 'object' || typeof (data as Record<string, unknown>).status !== 'string') {
    throw new ApiError('Réponse /health inattendue (champ status manquant).', 'invalid_response', response.status);
  }

  return data as { status: string };
}

/**
 * Envoie un scénario réel à POST /optimize.
 * Ne retourne jamais de résultat fictif en cas d'erreur ou d'indisponibilité.
 */
export async function submitOptimization(
  scenario: ScenarioRequest | ScenarioInput,
  options: ApiCallOptions = {},
): Promise<OptimizationResponse> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(scenario),
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Échec de connexion à POST ${baseUrl}/optimize : ${message}`, 'network');
  }

  if (!response.ok) {
    if (response.status === 401) notifyUnauthorized();
    const detail = await readErrorDetail(response);
    const hint =
      response.status === 404
        ? ' (endpoint /optimize absent : dépendance B3)'
        : response.status === 501
          ? ' (moteur non implémenté : dépendance B4/O5)'
          : '';
    throw new ApiError(
      `Erreur API ${response.status}${hint}${detail ? ` : ${detail}` : ''}`,
      'http',
      response.status,
      detail,
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('La réponse de /optimize n’est pas un JSON valide.', 'invalid_json', response.status);
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ApiError('La réponse de /optimize doit être un objet JSON.', 'invalid_response', response.status);
  }

  return data as OptimizationResponse;
}

/** Parcours F3 du projet, utilisant le même appel et la même gestion des erreurs. */
export function optimizeScenario(scenario: ScenarioInput): Promise<OptimizationResponse> {
  return submitOptimization(scenario);
}
