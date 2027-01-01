import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { referenceScenario } from '../src/examples/referenceScenario';
import ProjectScenarioEditor from '../src/features/workflow/ProjectScenarioEditor';
import { validateScenario } from '../src/types/scenario';

const clone = () => structuredClone(referenceScenario);

describe('F2 — validation du contrat B2', () => {
  it('accepte le scénario de référence et un champ forbiddenLinks optionnel', () => {
    expect(validateScenario(clone())).toEqual([]);
    const withForbidden = clone();
    withForbidden.forbiddenLinks = [{ origin: 'A', destination: 'C' }];
    expect(validateScenario(withForbidden)).toEqual([]);
  });

  it('refuse les dates non ISO, groupes inconnus et champs inconnus', () => {
    const badDate = clone();
    badDate.date = '2026-1-5';
    expect(validateScenario(badDate).some((e) => e.includes('date'))).toBe(true);
    const badCategory = clone();
    (badCategory.lots[0] as unknown as { category: string }).category = 'Z';
    expect(validateScenario(badCategory).some((e) => e.includes('groupe sanguin valide'))).toBe(true);
    expect(validateScenario({ ...clone(), unknown: 1 }).some((e) => e.includes('Champ inconnu'))).toBe(true);
  });

  it('accepte km=null comme liaison interdite et refuse doublons/conflits', () => {
    const forbidden = clone();
    forbidden.distances[0].km = null;
    expect(validateScenario(forbidden)).toEqual([]);
    const conflict = clone();
    conflict.forbiddenLinks = [{ origin: 'O', destination: 'A' }];
    expect(validateScenario(conflict).some((e) => e.includes('à la fois interdite'))).toBe(true);
    const duplicate = clone();
    duplicate.distances.push({ origin: 'O', destination: 'A', km: 9 });
    expect(validateScenario(duplicate).some((e) => e.includes('dupliquée'))).toBe(true);
  });
});

describe('F2 — formulaire intégré', () => {
  it('préserve les catégories X et Y dans les lots et demandes importés', () => {
    const old = clone();
    old.lots[0].category = old.demands[0].category = 'X';
    old.lots[1].category = old.demands[1].category = 'Y';
    render(<ProjectScenarioEditor onScenarioReady={async () => undefined} />);
    fireEvent.click(screen.getByText('Importer ou modifier le JSON complet'));
    fireEvent.change(screen.getByLabelText('Scénario JSON'), { target: { value: JSON.stringify(old) } });
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer le JSON' }));
    expect(screen.getAllByRole('combobox').map(el => (el as HTMLSelectElement).value))
      .toEqual(['X', 'Y', 'X', 'Y']);
    expect(screen.queryByText(/aucune demande compatible/)).toBeNull();
  });

  it('ouvre le fichier importé et permet d’annuler sans perdre la saisie', async () => {
    const submit = vi.fn();
    const { container } = render(<ProjectScenarioEditor onScenarioReady={submit} />);
    const capacity = screen.getByLabelText('Capacité du véhicule') as HTMLInputElement;
    fireEvent.change(capacity, { target: { value: '9' } });
    const input = container.querySelector('input[type=file]')!;
    fireEvent.change(input, { target: { files: [{ name: 'essai.json', text: async () => '{' }] } });
    const apply = await screen.findByRole('button', { name: 'Appliquer le JSON' });
    fireEvent.click(apply);
    expect(screen.getByRole('alert').textContent).toContain('JSON invalide');
    expect((screen.getByRole('button', { name: 'Valider et calculer' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler les changements JSON' }));
    expect(capacity.value).toBe('9');
    expect(submit).not.toHaveBeenCalled();
  });

  it('propose les groupes demandés et une case liaison interdite', () => {
    render(<ProjectScenarioEditor onScenarioReady={async () => undefined} />);
    const categories = screen.getAllByRole('combobox');
    expect(categories.length).toBeGreaterThan(0);
    const lot = categories[0] as HTMLSelectElement;
    expect(lot.value).toBe('O-');
    expect(Array.from(lot.options, option => option.value)).toEqual(['O-', 'A+']);
    const checkbox = screen.getAllByRole('checkbox', { name: 'Interdite' })[0];
    fireEvent.click(checkbox);
    expect((checkbox as HTMLInputElement).checked).toBe(true);
  });
});
