import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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

  it('refuse les dates non ISO, catégories hors X/Y et champs inconnus', () => {
    const badDate = clone();
    badDate.date = '2026-1-5';
    expect(validateScenario(badDate).some((e) => e.includes('date'))).toBe(true);
    const badCategory = clone();
    (badCategory.lots[0] as unknown as { category: string }).category = 'Z';
    expect(validateScenario(badCategory).some((e) => e.includes('X ou Y'))).toBe(true);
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
  it('propose X/Y et une case liaison interdite', () => {
    render(<ProjectScenarioEditor onScenarioReady={async () => undefined} />);
    const categories = screen.getAllByRole('combobox');
    expect(categories.length).toBeGreaterThan(0);
    expect((categories[0] as HTMLSelectElement).value).toBe('X');
    const checkbox = screen.getAllByRole('checkbox', { name: 'Interdite' })[0];
    fireEvent.click(checkbox);
    expect((checkbox as HTMLInputElement).checked).toBe(true);
  });
});
