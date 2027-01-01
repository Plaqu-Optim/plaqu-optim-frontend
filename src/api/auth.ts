import { API_URL, ApiError, type ApiCallOptions } from './client';
import type { AuthUser, LoginRequest, RegisterRequest, TokenResponse } from '../types/auth';

async function readAuthError(response: Response): Promise<string | undefined> {
  try {
    const text = await response.text();
    if (!text.trim()) return undefined;
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (typeof parsed.detail === 'string') return parsed.detail;
      if (Array.isArray(parsed.detail)) {
        const first = parsed.detail[0] as Record<string, unknown> | undefined;
        if (first && typeof first.msg === 'string') return first.msg;
      }
    } catch {
      return text.trim().slice(0, 300);
    }
    return text.trim().slice(0, 300);
  } catch {
    return undefined;
  }
}

export async function registerUser(
  payload: RegisterRequest,
  options: ApiCallOptions = {},
): Promise<AuthUser> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Impossible de joindre le serveur (${baseUrl}) : ${message}`, 'network');
  }

  if (!response.ok) {
    const detail = await readAuthError(response);
    throw new ApiError(
      detail ?? `Échec de l’inscription (${response.status})`,
      'http',
      response.status,
      detail,
    );
  }

  try {
    return (await response.json()) as AuthUser;
  } catch {
    throw new ApiError('Réponse /auth/register invalide (JSON attendu).', 'invalid_json', response.status);
  }
}

export async function loginUser(
  payload: LoginRequest,
  options: ApiCallOptions = {},
): Promise<TokenResponse> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Impossible de joindre le serveur (${baseUrl}) : ${message}`, 'network');
  }

  if (!response.ok) {
    const detail = await readAuthError(response);
    throw new ApiError(
      detail ?? `Échec de la connexion (${response.status})`,
      'http',
      response.status,
      detail,
    );
  }

  try {
    return (await response.json()) as TokenResponse;
  } catch {
    throw new ApiError('Réponse /auth/login invalide (JSON attendu).', 'invalid_json', response.status);
  }
}

export async function fetchCurrentUser(
  token: string,
  options: ApiCallOptions = {},
): Promise<AuthUser> {
  const baseUrl = (options.baseUrl ?? API_URL).replace(/\/$/, '');
  const fetchFn = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: options.signal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau inconnue';
    throw new ApiError(`Impossible de joindre le serveur (${baseUrl}) : ${message}`, 'network');
  }

  if (!response.ok) {
    const detail = await readAuthError(response);
    throw new ApiError(
      detail ?? `Session invalide (${response.status})`,
      'http',
      response.status,
      detail,
    );
  }

  try {
    return (await response.json()) as AuthUser;
  } catch {
    throw new ApiError('Réponse /auth/me invalide (JSON attendu).', 'invalid_json', response.status);
  }
}
