import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App';
import { getStoredToken, setStoredToken, submitOptimization } from '../src/api/client';
import { PROVISIONAL_ABC_SCENARIO_TEMPLATE } from '../src/features/workflow/referenceScenarios';

afterEach(() => {
  vi.unstubAllGlobals();
  setStoredToken(null);
});

describe('Authentification frontend', () => {
  it('affiche la page de connexion sans jeton', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /Se connecter/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Scénario' })).toBeNull();
  });

  it('valide l’inscription puis bascule vers la connexion', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ id: 'u1', email: 'doc@hopital.fr', created_at: '2027-01-01T00:00:00Z' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Inscription' }));
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'doc@hopital.fr' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));

    expect(screen.getByRole('alert').textContent).toContain('au moins 8 caractères');
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'ValidPassword123!' } });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), { target: { value: 'ValidPassword123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Compte créé avec succès'));
    expect(screen.getByRole('heading', { name: /Se connecter/i })).toBeTruthy();
  });

  it('connecte l’utilisateur, restaure la session et permet la déconnexion', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-token-123',
            token_type: 'bearer',
            user: { id: 'u1', email: 'doc@hopital.fr', created_at: '2027-01-01T00:00:00Z' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({ id: 'u1', email: 'doc@hopital.fr', created_at: '2027-01-01T00:00:00Z' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(<App />);
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'doc@hopital.fr' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'ValidPassword123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Scénario' })).toBeTruthy());
    expect(getStoredToken()).toBe('jwt-token-123');
    unmount();

    // Restauration de session au rechargement
    render(<App />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Scénario' })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));
    expect(getStoredToken()).toBeNull();
    expect(screen.getByRole('heading', { name: /Se connecter/i })).toBeTruthy();
  });

  it('efface un jeton invalide lors de la restauration de session', async () => {
    setStoredToken('expired-token');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ detail: 'Jeton invalide' }), { status: 401 })),
    );

    render(<App />);
    await waitFor(() => expect(screen.getByRole('heading', { name: /Se connecter/i })).toBeTruthy());
    expect(getStoredToken()).toBeNull();
  });

  it('ajoute Authorization Bearer sur POST /optimize et gère 401', async () => {
    setStoredToken('abc-token');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ detail: 'Non authentifié' }), { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      submitOptimization(PROVISIONAL_ABC_SCENARIO_TEMPLATE),
    ).rejects.toThrow(/401/);

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc-token');
    expect(getStoredToken()).toBeNull();
  });
});
