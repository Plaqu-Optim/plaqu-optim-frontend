// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ShortageTable } from '../src/features/shortages/ShortageTable';
import {
  filterShortageRows, groupShortagesByHospital, normalizeShortageRow,
  normalizeShortagesFromResponse, summarizeShortages,
} from '../src/features/shortages/shortageUtils';

afterEach(cleanup);

describe('F9 — contrat de couverture', () => {
  it('utilise les détails B2 et conserve les anciens résultats sans inventer de livraison', () => {
    const legacy = normalizeShortagesFromResponse({
      remainingShortages: [
        { hospitalId: 'H2', category: 'O-', quantity: 5 },
        { hospitalId: 'H3', category: 'AB+', quantity: 5 },
        { hospitalId: 'H5', category: 'O-', quantity: 5 },
      ],
    });
    const summary = summarizeShortages(legacy.shortages);
    expect(summary).toMatchObject({
      totalRows: 3, totalRemaining: 15, totalInitial: undefined,
      totalDelivered: undefined, unknownCount: 3, uncoveredCount: 0,
    });
    const details = normalizeShortagesFromResponse({
      remainingShortages: [{ hospitalId: 'B', category: 'O-', quantity: 3 }],
      shortageDetails: [
        { hospitalId: 'A', category: 'A+', initialShortage: 0, delivered: 0, remaining: 0, status: 'covered' },
        { hospitalId: 'B', category: 'O-', initialShortage: 5, delivered: 2, remaining: 3, status: 'partial' },
        { hospitalId: 'B', category: 'B+', initialShortage: 4, delivered: 0, remaining: 4, status: 'uncovered' },
      ],
    });
    expect(summarizeShortages(details.shortages)).toMatchObject({
      totalRows: 3, concernedCount: 2, coveredCount: 1, partialCount: 1,
      uncoveredCount: 1, totalInitial: 9, totalDelivered: 2, totalRemaining: 7,
    });
    expect(groupShortagesByHospital(details.shortages).map(g => g.rows.length)).toEqual([1, 2]);
  });

  it('filtre par hôpital, statut et diagnostic avec des indicateurs globaux stables', () => {
    const shortages = [
      { hospital: 'A', category: 'A+', remaining: 0, delivered: 2 },
      { hospital: 'B', category: 'O-', remaining: 3, delivered: 2, reason: 'Motif fourni' },
      { hospital: 'B', category: 'B+', remaining: 4, delivered: 0 },
    ];
    const rows = shortages.map(normalizeShortageRow);
    expect(filterShortageRows(rows, 'partial', 'B')).toHaveLength(1);
    const view = render(<ShortageTable shortages={shortages} />);
    const status = screen.getByLabelText('Statut');
    fireEvent.change(status, { target: { value: 'no_diagnostic' } });
    expect(view.queryByText('Motif fourni')).toBeNull();
    fireEvent.change(screen.getByLabelText('Hôpital'), { target: { value: 'B' } });
    expect(view.queryByText('Hôpital A')).toBeNull();
    expect(within(screen.getByRole('table')).getByText('B+')).toBeTruthy();
    fireEvent.change(status, { target: { value: 'partial' } });
    expect(screen.getByText('Motif fourni')).toBeTruthy();
    expect(view.queryByText('B+')).toBeNull();
    expect(screen.getByText('Total restant').nextElementSibling?.textContent).toBe('7');
  });

  it('distingue zéro, absence et données incohérentes', () => {
    expect(normalizeShortageRow({ hospital: 'A', category: 'X', remaining: 2 }, 0).status).toBe('unknown');
    expect(normalizeShortageRow({ hospital: 'A', category: 'X', remaining: 2, delivered: 0 }, 0).status).toBe('uncovered');
    expect(normalizeShortageRow({ hospital: 'A', category: 'X', remaining: 2, initialShortage: 5 }, 0))
      .toMatchObject({ delivered: 3, status: 'partial' });
    expect(normalizeShortageRow({ hospital: 'A', category: 'X', remaining: 2, initialShortage: 1 }, 0).status).toBe('invalid');
    expect(normalizeShortageRow({ hospital: 'A', category: 'X', remaining: NaN }, 0).status).toBe('invalid');
    expect(normalizeShortageRow({ hospital: 'A', category: 'X', remaining: 1.5 }, 0).status).toBe('invalid');
    expect(normalizeShortageRow({
      hospital: 'A', category: 'X', remaining: 2, delivered: 0, status: 'covered',
    }, 0).status).toBe('invalid');
    expect(normalizeShortagesFromResponse({ shortageDetails: null, remainingShortages: [] }).shortages).toEqual([]);
  });

});
