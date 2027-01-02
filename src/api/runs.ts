import { API_URL, ApiError, getAuthHeaders, notifyUnauthorized, type ApiCallOptions } from './client';
import type { ScenarioRequest } from '../types/optimization';
import type { ScenarioInput } from '../types/scenario';
import type { RecordedRun } from '../types/runs';

async function readRunError(response: Response): Promise<string | undefined> {
  try {
    const text = await response.text();
    if (!text.trim()) return undefined;
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (typeof parsed.detail === 'string') return parsed.detail;
  } catch {
    return undefined;
  }
  return undefined;
}

/** Execute and save once using the backend's RunRequest envelope. */
export async function createRun(
  input: ScenarioRequest | ScenarioInput,
  options: ApiCallOptions = {},
): Promise<RecordedRun> {
  const { searchParameters, ...scenario } = input;
  if (!searchParameters || typeof searchParameters !== 'object' || Array.isArray(searchParameters)) {
    throw new ApiError('Les paramètres de recherche sont requis.', 'invalid_response');
  }
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(`${baseUrl}/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ scenario, parameters: searchParameters }),
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Échec de connexion à POST ${baseUrl}/runs : ${message}`, 'network');
  }
  if (!response.ok) {
    if (response.status === 401) notifyUnauthorized();
    const detail = await readRunError(response);
    throw new ApiError(
      `Erreur API ${response.status}${detail ? ` : ${detail}` : ''}`,
      'http', response.status, detail,
    );
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('La réponse de /runs n’est pas un JSON valide.', 'invalid_json', response.status);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !('result' in data) || !data.result || typeof data.result !== 'object' || Array.isArray(data.result)) {
    throw new ApiError('La réponse de /runs ne contient pas de résultat valide.', 'invalid_response', response.status);
  }
  return data as RecordedRun;
}

export async function listRuns(options: ApiCallOptions = {}): Promise<RecordedRun[]> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/runs`, {
      headers: { ...getAuthHeaders() },
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Impossible de charger l’historique (${baseUrl}) : ${message}`, 'network');
  }

  if (!response.ok) {
    if (response.status === 401) notifyUnauthorized();
    const detail = await readRunError(response);
    throw new ApiError(detail ?? `Erreur API (${response.status})`, 'http', response.status, detail);
  }

  return (await response.json()) as RecordedRun[];
}

export async function replayRun(runId: string, options: ApiCallOptions = {}): Promise<RecordedRun> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/runs/${encodeURIComponent(runId)}/replay`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Impossible de rejouer l’exécution (${baseUrl}) : ${message}`, 'network');
  }

  if (!response.ok) {
    if (response.status === 401) notifyUnauthorized();
    const detail = await readRunError(response);
    throw new ApiError(detail ?? `Erreur API (${response.status})`, 'http', response.status, detail);
  }

  return (await response.json()) as RecordedRun;
}
