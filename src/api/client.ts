import type { ScenarioInput } from '../types/scenario';

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export async function getHealth(): Promise<{ status: string }> {
  const response = await fetch(`${apiUrl}/health`);
  if (!response.ok) throw new Error(`API indisponible (${response.status})`);
  return response.json();
}

export async function optimizeScenario(scenario: ScenarioInput): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scenario),
    });
  } catch {
    throw new Error(`Impossible de joindre l’API à ${apiUrl}. Vérifie que le backend est démarré et que son origine autorise le frontend.`);
  }

  const body = await response.text();
  let payload: unknown;
  try {
    payload = body ? JSON.parse(body) : undefined;
  } catch {
    payload = body;
  }
  if (!response.ok) {
    const detail = payload && typeof payload === 'object' && 'detail' in payload
      ? (payload as { detail: unknown }).detail
      : undefined;
    const reason = typeof detail === 'string' ? detail : detail ? JSON.stringify(detail) : `HTTP ${response.status}`;
    throw new Error(`Le calcul a échoué : ${reason}`);
  }
  if (payload === undefined) throw new Error('L’API a répondu sans résultat JSON.');
  return payload;
}
