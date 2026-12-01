const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export async function getHealth(): Promise<{ status: string }> {
  const response = await fetch(`${apiUrl}/health`);
  if (!response.ok) throw new Error(`API indisponible (${response.status})`);
  return response.json();
}
