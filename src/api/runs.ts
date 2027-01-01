import { API_URL, ApiError, getAuthHeaders, notifyUnauthorized, type ApiCallOptions } from './client';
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
