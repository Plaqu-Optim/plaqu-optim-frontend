import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../src/App';
import { setStoredToken } from '../src/api/client';
import { referenceComparison } from '../src/examples/referenceComparison';
import { referenceScenario } from '../src/examples/referenceScenario';
import { comparisonInput } from '../src/features/workflow/comparisonInput';

beforeEach(() => setStoredToken('test-token'));
afterEach(() => {
  vi.unstubAllGlobals();
  setStoredToken(null);
});

it.each([422, 502, 503])('affiche l’erreur B7 %i sans substituer de maquette', async status => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/auth/me')) {
      return { status: 200, ok: true, json: async () => ({ id: 'u1', email: 'test@hopital.fr', created_at: '2027-01-01T00:00:00Z' }) };
    }
    return { status, ok: false };
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Comparer' }));
  fireEvent.click(button('Afficher la maquette de comparaison'));
  fireEvent.click(button('Comparer via l’API'));
  expect((await screen.findByRole('alert')).textContent).toContain(String(status));
  expect(screen.queryByText('+16 points')).toBeNull();
  expect(button('Comparer via l’API').disabled).toBe(false);
});

function button(name: string) {
  return screen.getByRole('button', { name }) as HTMLButtonElement;
}

it('envoie les modifications du projet directement à B7 sans passer par optimize', async () => {
  const request = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/auth/me')) {
      return { ok: true, json: async () => ({ id: 'u1', email: 'test@hopital.fr', created_at: '2027-01-01T00:00:00Z' }) };
    }
    return { ok: true, json: async () => referenceComparison };
  });
  vi.stubGlobal('fetch', request);
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Date du scénario'), { target: { value: '2026-12-03' } });
  fireEvent.click(button('Comparer'));
  fireEvent.click(button('Comparer via l’API'));
  expect(await screen.findByText('+16 points')).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1][0]).toMatch(/\/compare$/);
  expect(JSON.parse((request.mock.calls[1][1] as RequestInit).body as string).date).toBe('2026-12-03');
  expect(screen.queryByText(/Maquette d’affichage fictive/)).toBeNull();
});

it('utilise le gabarit actif et désactive la comparaison si le JSON devient invalide', async () => {
  const request = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/auth/me')) {
      return { ok: true, json: async () => ({ id: 'u1', email: 'test@hopital.fr', created_at: '2027-01-01T00:00:00Z' }) };
    }
    return { ok: true, json: async () => referenceComparison };
  });
  vi.stubGlobal('fetch', request);
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Charger demande partielle (provisoire)' }));
  fireEvent.click(button('Comparer'));
  fireEvent.click(button('Comparer via l’API'));
  expect(await screen.findByText('+16 points')).toBeTruthy();
  const sent = JSON.parse((request.mock.calls[1][1] as RequestInit).body as string);
  expect(sent.hospitals[0]).toEqual({ id: 'A' });
  expect(sent.lots[0].expiresOn).toBe('2026-01-17');
  expect(sent.vehicleCapacity).toBe(2);
  expect(sent.distances).toHaveLength(12);
  expect(sent.costParameters.perShortage).toBe(10);
  fireEvent.click(button('Scénario'));
  fireEvent.click(screen.getByRole('tab', { name: 'JSON brut' }));
  fireEvent.change(screen.getByRole('textbox', { name: /Scénario JSON envoyé/ }), { target: { value: '{' } });
  fireEvent.click(button('Comparer'));
  expect(button('Comparer via l’API').disabled).toBe(true);
  expect(screen.queryByText('+16 points')).toBeNull();
});

it('conserve le format B2 et ses liaisons interdites', () => {
  const input = { ...referenceScenario, forbiddenLinks: [{ origin: 'B', destination: 'O' }] };
  expect(comparisonInput(JSON.stringify(input))).toEqual(input);
});

it('ne compare pas une ancienne version du formulaire quand le JSON est en attente', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    json: async () => ({ id: 'u1', email: 'test@hopital.fr', created_at: '2027-01-01T00:00:00Z' }),
  })));
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Scénario JSON'), { target: { value: '{}' } });
  fireEvent.click(button('Comparer'));
  expect(button('Comparer via l’API').disabled).toBe(true);
  fireEvent.click(button('Afficher la maquette de comparaison'));
  expect(screen.getByText(/Maquette d’affichage fictive/)).toBeTruthy();
});
