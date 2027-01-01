// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  coverageStatusLabel,
  extractExplanations,
  extractGlobalDiagnostics,
  filterShortageRows,
  formatQuantity,
  getCoverageStatus,
  groupShortagesByHospital,
  normalizeShortageRow,
  normalizeShortagesFromResponse,
  resolveInitialShortage,
  summarizeShortages,
} from '../src/features/shortages/shortageUtils';
import { ShortageTable } from '../src/features/shortages/ShortageTable';
import ScenarioPage from '../src/pages/ScenarioPage';
import ResultsPage from '../src/pages/ResultsPage';
import { ApiError, getHealth, submitOptimization } from '../src/api/client';
import { validateScenarioJson } from '../src/features/workflow/validation';
import { computeSharingSavings, groupTransfersByStop } from '../src/features/workflow/resultUtils';
import {
  PROVISIONAL_ABC_SCENARIO_TEMPLATE,
  PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE,
  REFERENCE_PLAN_BENCHMARK,
} from '../src/features/workflow/referenceScenarios';
import type { OptimizationResponse } from '../src/types/optimization';

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('F9 — Calculs et normalisation des déficits', () => {
  it('calcule le déficit initial à partir de delivered + remaining', () => {
    assert.equal(resolveInitialShortage({ delivered: 2, remaining: 3 }), 5);
    assert.equal(resolveInitialShortage({ delivered: 0, remaining: 4 }), 4);
    assert.equal(resolveInitialShortage({ delivered: 4, remaining: 0 }), 4);
  });

  it('privilégie initialShortage explicite (y compris 0)', () => {
    assert.equal(resolveInitialShortage({ initialShortage: 6, delivered: 2, remaining: 3 }), 6);
    assert.equal(resolveInitialShortage({ initialShortage: 0, delivered: 0, remaining: 0 }), 0);
  });

  it('ne suppose jamais delivered = 0 lorsque la valeur est absente', () => {
    assert.equal(resolveInitialShortage({ remaining: 2 }), undefined);
    assert.equal(getCoverageStatus(2, undefined), 'unknown');
    assert.equal(coverageStatusLabel('unknown'), 'Couverture indéterminée');
  });

  it('gère les valeurs nulles (0) et les statuts de couverture', () => {
    assert.equal(formatQuantity(0), '0');
    assert.equal(formatQuantity(undefined), '—');
    assert.equal(getCoverageStatus(0, 4), 'covered');
    assert.equal(getCoverageStatus(0, 0), 'covered');
    assert.equal(getCoverageStatus(3, 2), 'partial');
    assert.equal(getCoverageStatus(4, 0), 'uncovered');
    assert.equal(getCoverageStatus(undefined, 2), 'invalid');
  });

  it('rejette les nombres négatifs ou NaN', () => {
    assert.equal(resolveInitialShortage({ delivered: -1, remaining: 3 }), undefined);
    assert.equal(resolveInitialShortage({ delivered: 2, remaining: Number.NaN }), undefined);
    assert.equal(resolveInitialShortage({ initialShortage: -2, remaining: 1 }), undefined);
  });

  it('n’invente aucune explication et filtre les chaînes vides', () => {
    assert.deepEqual(extractExplanations({}), { explanations: [], hasCandidateRejection: false });
    assert.deepEqual(extractExplanations({ reason: '   ' }), { explanations: [], hasCandidateRejection: false });
    assert.deepEqual(extractExplanations({ reason: null }), { explanations: [], hasCandidateRejection: false });
  });

  it('conserve uniquement les diagnostics fournis par le moteur et détecte les rejets de candidat', () => {
    const result = extractExplanations({
      reason: 'Capacité véhicule insuffisante sur ce transfert',
      diagnostics: [
        'Capacité véhicule insuffisante sur ce transfert',
        { code: 'CAP', message: 'Candidat A→B rejeté', scope: 'candidate_rejected' },
      ],
    });
    assert.deepEqual(result.explanations, [
      'Capacité véhicule insuffisante sur ce transfert',
      '[CAP] Candidat A→B rejeté',
    ]);
    assert.equal(result.hasCandidateRejection, true);
  });

  it('organise et trie de manière déterministe par hôpital et catégorie', () => {
    const groups = groupShortagesByHospital([
      { hospital: 'E', category: 'Y', delivered: 0, remaining: 4 },
      { hospital: 'D', category: 'Y', delivered: 1, remaining: 1 },
      { hospital: 'D', category: 'X', delivered: 2, remaining: 3 },
    ]);
    assert.deepEqual(groups.map((g) => g.hospital), ['D', 'E']);
    assert.deepEqual(groups[0].rows.map((r) => r.category), ['X', 'Y']);
    assert.equal(groups[0].initialTotal, 7);
    assert.equal(groups[0].deliveredTotal, 3);
    assert.equal(groups[0].remainingTotal, 4);
  });

  it('laisse le total initial indéterminé si une ligne manque delivered', () => {
    const groups = groupShortagesByHospital([
      { hospital: 'F', category: 'X', delivered: 1, remaining: 2 },
      { hospital: 'F', category: 'Y', remaining: 3 },
    ]);
    assert.equal(groups[0].initialTotal, undefined);
    assert.equal(groups[0].deliveredTotal, undefined);
    assert.equal(groups[0].remainingTotal, 5);
  });

  it('extrait de manière défensive remainingShortages depuis une réponse API', () => {
    assert.deepEqual(normalizeShortagesFromResponse(null), { shortages: [], isPresent: false, ignoredCount: 0 });
    assert.deepEqual(normalizeShortagesFromResponse({}), { shortages: [], isPresent: false, ignoredCount: 0 });
    assert.deepEqual(normalizeShortagesFromResponse({ remainingShortages: 'invalid' }), {
      shortages: [],
      isPresent: false,
      ignoredCount: 1,
    });
    const parsed = normalizeShortagesFromResponse({
      remainingShortages: [null, { hospital: 'D', category: 'X', delivered: 2, remaining: 3 }],
    });
    assert.equal(parsed.isPresent, true);
    assert.equal(parsed.ignoredCount, 1);
    assert.equal(parsed.shortages.length, 1);
  });
});

describe('F9 — Rendu React ShortageTable', () => {
  it('affiche un état honnête lorsqu’aucune donnée n’a encore été fournie', () => {
    const html = renderToStaticMarkup(createElement(ShortageTable, { shortages: null, hasData: false }));
    assert.match(html, /Aucune donnée de déficit fournie/);
    assert.doesNotMatch(html, /mock/i);
  });

  it('affiche l’état vide lorsque l’API renvoie 0 déficit', () => {
    const html = renderToStaticMarkup(createElement(ShortageTable, { shortages: [], hasData: true }));
    assert.match(html, /Aucun déficit restant signalé/);
  });

  it('affiche initial, livré, restant, les zéros et aucune explication inventée', () => {
    const html = renderToStaticMarkup(
      createElement(ShortageTable, {
        shortages: [
          { hospital: 'D', category: 'X', delivered: 2, remaining: 3 },
          { hospital: 'E', category: 'Y', delivered: 0, remaining: 4 },
          { hospital: 'F', category: 'X', remaining: 2 },
        ],
      }),
    );
    assert.match(html, /Hôpital D/);
    assert.match(html, /Hôpital E/);
    assert.match(html, /Hôpital F/);
    assert.match(html, /Partiellement couvert/);
    assert.match(html, /Non couvert/);
    assert.match(html, /Couverture indéterminée/);
    assert.match(html, /<td class="num">0<\/td>/);
    assert.match(html, /<td class="num">5<\/td>/);
    assert.match(html, /Aucun diagnostic fourni par le moteur\./);
    assert.doesNotMatch(html, /Motif d'exemple/);
  });

  it('affiche la note sur le rejet de candidat lorsqu’un tel diagnostic est fourni', () => {
    const html = renderToStaticMarkup(
      createElement(ShortageTable, {
        shortages: [
          {
            hospital: 'C',
            category: 'Y',
            delivered: 1,
            remaining: 2,
            diagnostics: [{ code: 'REJ', message: 'Transfert candidat écarté', scope: 'candidate_rejected' }],
          },
        ],
      }),
    );
    assert.match(html, /\[REJ\] Transfert candidat écarté/);
    assert.match(html, /Cela ne prouve pas que l’ensemble du scénario est impossible/);
  });
});

describe('F6 — Validation, client API et affichage des résultats', () => {
  it('valide les gabarits provisoires A-B-C et partiel', () => {
    assert.equal(validateScenarioJson(JSON.stringify(PROVISIONAL_ABC_SCENARIO_TEMPLATE)).valid, true);
    assert.equal(validateScenarioJson(JSON.stringify(PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE)).valid, true);
  });

  it('vérifie la cohérence des repères documentés A-B-C', () => {
    assert.deepEqual(REFERENCE_PLAN_BENCHMARK.route, ['O', 'A', 'B', 'C', 'O']);
    assert.equal(REFERENCE_PLAN_BENCHMARK.vehicleCapacity, 4);
    assert.equal(REFERENCE_PLAN_BENCHMARK.totalDistanceKm, 20);
    assert.equal(
      REFERENCE_PLAN_BENCHMARK.travelCost +
        REFERENCE_PLAN_BENCHMARK.shortagePenalty +
        REFERENCE_PLAN_BENCHMARK.expirationPenalty,
      REFERENCE_PLAN_BENCHMARK.totalCost,
    );
    assert.equal(REFERENCE_PLAN_BENCHMARK.totalCost, 22);
    assert.equal(REFERENCE_PLAN_BENCHMARK.withoutSharingCost, 80);
    // Vérifie que la boucle O->A->B->C->O du gabarit totalise 20 km
    const d = PROVISIONAL_ABC_SCENARIO_TEMPLATE.distances as Array<{ origin: string; destination: string; km: number }>;
    const km = (from: string, to: string) => d.find((item) => item.origin === from && item.destination === to)?.km ?? 0;
    assert.equal(km('O', 'A') + km('A', 'B') + km('B', 'C') + km('C', 'O'), 20);
  });

  it('rejette les entrées invalides avec des messages explicites', () => {
    assert.equal(validateScenarioJson('').valid, false);
    assert.equal(validateScenarioJson('{invalid json').valid, false);
    assert.equal(validateScenarioJson('[]').valid, false);
    const bad = validateScenarioJson(JSON.stringify({
      hospitals: [],
      vehicleCapacity: 0,
      lots: 'not-array',
      distances: { A: { B: -5 } },
    }));
    assert.equal(bad.valid, false);
    assert.ok(bad.errors.length >= 4);
  });

  it('getHealth gère 200 OK et erreur HTTP', async () => {
    const ok = await getHealth({
      baseUrl: 'http://localhost:8000',
      fetchImpl: async () => makeJsonResponse({ status: 'ok' }),
    });
    assert.deepEqual(ok, { status: 'ok' });

    await assert.rejects(
      () =>
        getHealth({
          baseUrl: 'http://localhost:8000',
          fetchImpl: async () => makeJsonResponse({ detail: 'down' }, 503),
        }),
      (err: unknown) => err instanceof ApiError && err.kind === 'http' && err.status === 503,
    );
  });

  it('submitOptimization appelle POST /optimize et retourne la réponse réelle', async () => {
    let seenMethod = '';
    let seenUrl = '';
    const sampleResponse: OptimizationResponse = {
      route: ['O', 'A', 'B', 'C', 'O'],
      costBreakdown: { totalDistanceKm: 20, travelCost: 20, shortagePenalty: 0, expirationPenalty: 2, totalCost: 22 },
      remainingShortages: [],
      runtimeMs: 12,
    };

    const actual = await submitOptimization(PROVISIONAL_ABC_SCENARIO_TEMPLATE, {
      baseUrl: 'http://localhost:8000/',
      fetchImpl: async (url, init) => {
        seenUrl = String(url);
        seenMethod = init?.method ?? 'GET';
        return makeJsonResponse(sampleResponse);
      },
    });

    assert.equal(seenUrl, 'http://localhost:8000/optimize');
    assert.equal(seenMethod, 'POST');
    assert.deepEqual(actual, sampleResponse);
  });

  it('submitOptimization remonte proprement les erreurs HTTP, réseau, JSON invalide et réponse inattendue', async () => {
    await assert.rejects(
      () =>
        submitOptimization(PROVISIONAL_ABC_SCENARIO_TEMPLATE, {
          fetchImpl: async () => makeJsonResponse({ detail: 'Not Found' }, 404),
        }),
      (err: unknown) => err instanceof ApiError && err.kind === 'http' && err.status === 404 && /B3/.test(err.message),
    );

    await assert.rejects(
      () =>
        submitOptimization(PROVISIONAL_ABC_SCENARIO_TEMPLATE, {
          fetchImpl: async () => {
            throw new TypeError('Failed to fetch');
          },
        }),
      (err: unknown) => err instanceof ApiError && err.kind === 'network',
    );

    await assert.rejects(
      () =>
        submitOptimization(PROVISIONAL_ABC_SCENARIO_TEMPLATE, {
          fetchImpl: async () => new Response('not json', { status: 200 }),
        }),
      (err: unknown) => err instanceof ApiError && err.kind === 'invalid_json',
    );

    await assert.rejects(
      () =>
        submitOptimization(PROVISIONAL_ABC_SCENARIO_TEMPLATE, {
          fetchImpl: async () => makeJsonResponse(['unexpected', 'array'], 200),
        }),
      (err: unknown) => err instanceof ApiError && err.kind === 'invalid_response',
    );
  });

  it('ResultsPage affiche le repère documenté (sans résultats fictifs) quand result est null', () => {
    const html = renderToStaticMarkup(createElement(ResultsPage, { result: null }));
    assert.match(html, /Aucun calcul exécuté/);
    assert.match(html, /Repère documenté — non calculé par le moteur/);
    assert.match(html, /O → A → B → C → O/);
    assert.match(html, /4 → 0 → 3/);
    assert.match(html, /22 pts/);
    assert.match(html, /80 pts/);
  });

  it('ResultsPage affiche les données réelles d’un scénario partiellement couvert', () => {
    const apiResult: OptimizationResponse = {
      route: ['O', 'A', 'B', 'O'],
      transfers: [
        { hospital: 'A', action: 'Collecte', category: 'X', quantity: 2, loadBefore: 0, loadAfter: 2 },
        { hospital: 'B', action: 'Livraison', category: 'X', quantity: 2, loadBefore: 2, loadAfter: 0 },
      ],
      costBreakdown: {
        totalDistanceKm: 17,
        travelCost: 17,
        shortagePenalty: 60,
        expirationPenalty: 0,
        totalCost: 77,
      },
      expiredUnits: 0,
      remainingShortages: [
        { hospital: 'B', category: 'X', delivered: 2, remaining: 3 },
        { hospital: 'C', category: 'Y', delivered: 0, remaining: 3 },
      ],
      runtimeMs: 8,
    };

    const html = renderToStaticMarkup(createElement(ResultsPage, { result: apiResult }));
    assert.match(html, /Réponse réelle de l’API/);
    assert.match(html, /route-step-index">1<\/span><strong>O<\/strong>/);
    assert.match(html, /route-step-index">2<\/span><strong>A<\/strong>/);
    assert.match(html, /route-step-index">3<\/span><strong>B<\/strong>/);
    assert.match(html, /route-step-index">4<\/span><strong>O<\/strong>/);
    assert.match(html, /Charge véhicule : 0 → 2/);
    assert.match(html, /Charge véhicule : 2 → 0/);
    assert.match(html, /77 pts/);
    assert.match(html, /Hôpital B/);
    assert.match(html, /Hôpital C/);
    assert.match(html, /Partiellement couvert/);
    assert.match(html, /Non couvert/);
    assert.match(html, /Aucun diagnostic fourni par le moteur\./);
    assert.match(html, /Voir la réponse JSON brute/);
  });

  it('ResultsPage distingue explicitement un exemple de développement', () => {
    const html = renderToStaticMarkup(
      createElement(ResultsPage, { result: { isExample: true, route: ['O', 'A', 'O'] } }),
    );
    assert.match(html, /Exemple de développement/);
    assert.match(html, /Aucune donnée de déficit fournie/);
  });

  it('regroupe les opérations par arrêt et trace correctement 4 → 0 → 3 chez B', () => {
    const groups = groupTransfersByStop([
      { hospital: 'A', action: 'Collecte', category: 'X', quantity: 4, loadBefore: 0, loadAfter: 4 },
      { hospital: 'B', action: 'Livraison', category: 'X', quantity: 4, loadBefore: 4, loadAfter: 0 },
      { hospital: 'B', action: 'Collecte', category: 'Y', quantity: 3, loadBefore: 0, loadAfter: 3 },
      { hospital: 'C', action: 'Livraison', category: 'Y', quantity: 3, loadBefore: 3, loadAfter: 0 },
    ]);
    assert.deepEqual(groups.map((g) => g.stop), ['A', 'B', 'C']);
    assert.equal(groups[0].loadTrace, '0 → 4');
    assert.equal(groups[1].loadTrace, '4 → 0 → 3');
    assert.equal(groups[1].operations.length, 2);
    assert.equal(groups[2].loadTrace, '3 → 0');
    assert.equal(groupTransfersByStop([{ hospital: 'A', action: 'Collecte', category: 'X', quantity: 2 }])[0].loadTrace, '—');
  });

  it('calcule le gain du partage uniquement lorsque les deux coûts sont présents', () => {
    assert.equal(computeSharingSavings({ totalCost: 22, withoutSharingCost: 80 }), 58);
    assert.equal(computeSharingSavings({ totalCost: 22 }), undefined);
    assert.equal(computeSharingSavings(undefined), undefined);
  });

  it('rejette aussi les scénarios incomplets (hôpitaux dupliqués, lot inconnu, péremption négative, maxIterations)', () => {
    const bad = validateScenarioJson(JSON.stringify({
      depot: '  ',
      hospitals: ['A', 'A', ''],
      vehicleCapacity: 4,
      lots: [{ hospital: 'Z', category: '', quantity: 2, expiresInDays: -1 }],
      demands: [{ hospital: 'B', category: 'X', quantity: -3 }],
      searchParameters: { maxIterations: 0 },
    }));
    assert.equal(bad.valid, false);
    assert.ok(bad.errors.length >= 7);
  });

  it('ScenarioPage affiche le stepper F6, les modes Formulaire/JSON et le repère A → B → C séparé', () => {
    const html = renderToStaticMarkup(
      createElement(ScenarioPage, {
        scenarioText: JSON.stringify(PROVISIONAL_ABC_SCENARIO_TEMPLATE, null, 2),
      }),
    );
    assert.match(html, /1\. Connexion \/health/);
    assert.match(html, /Formulaire structuré/);
    assert.match(html, /JSON brut/);
    assert.match(html, /Capacité véhicule/);
    assert.match(html, /Lots disponibles/);
    assert.match(html, /Demandes exprimées/);
    assert.match(html, /Repère du scénario de référence A → B → C \(non calculé\)/);
  });

  it('F9 gère initialDemand, résumé, filtres et diagnostics globaux', () => {
    assert.equal(resolveInitialShortage({ initialDemand: 9, delivered: 2, remaining: 3 }), 5);
    assert.equal(resolveInitialShortage({ initialDemand: 9, remaining: 3 }), undefined);
    const summary = summarizeShortages([
      { hospital: 'A', category: 'X', delivered: 4, remaining: 0 },
      { hospital: 'B', category: 'X', delivered: 2, remaining: 3, reason: 'Capacité atteinte' },
      { hospital: 'C', category: 'Y', delivered: 0, remaining: 3 },
    ]);
    assert.equal(summary.totalRows, 3);
    assert.equal(summary.coveredCount, 1);
    assert.equal(summary.partialCount, 1);
    assert.equal(summary.uncoveredCount, 1);
    assert.equal(summary.withDiagnosticCount, 1);
    assert.equal(summary.totalInitial, 12);
    assert.equal(summary.totalDelivered, 6);
    assert.equal(summary.totalRemaining, 6);

    const rows = [
      normalizeShortageRow({ hospital: 'A', category: 'X', delivered: 4, remaining: 0 }, 0),
      normalizeShortageRow({ hospital: 'B', category: 'X', delivered: 2, remaining: 3, reason: 'Capacité atteinte' }, 1),
    ];
    assert.equal(filterShortageRows(rows, 'unmet', 'all').length, 1);
    assert.equal(filterShortageRows(rows, 'covered', 'all').length, 1);
    assert.equal(filterShortageRows(rows, 'no_diagnostic', 'A').length, 1);

    const globalDiags = extractGlobalDiagnostics({
      diagnostics: [
        { code: 'REJ', message: 'Transfert écarté', scope: 'transfer_rejected', hospital: 'B', category: 'X' },
      ],
    });
    assert.equal(globalDiags.length, 1);
    assert.equal(globalDiags[0].candidateRejected, true);

    const html = renderToStaticMarkup(
      createElement(ShortageTable, {
        shortages: [{ hospital: 'B', category: 'X', delivered: 2, remaining: 3 }],
        globalDiagnostics: globalDiags,
      }),
    );
    assert.match(html, /Diagnostics globaux fournis par le moteur/);
    assert.match(html, /transfert candidat rejeté/);
    assert.match(html, /Filtrer les besoins non couverts/);
  });
});

import {
  PROVISIONAL_ABC_SCENARIO_TEMPLATE,
  PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE,
} from '../src/features/workflow/referenceScenarios';

describe('Issue #19 — distances list format in referenceScenarios', () => {
  it('uses an array of { origin, destination, km } objects instead of a matrix', () => {
    for (const template of [PROVISIONAL_ABC_SCENARIO_TEMPLATE, PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE]) {
      assert.equal(Array.isArray(template.distances), true);
      const list = template.distances as Array<{ origin: string; destination: string; km: number }>;
      assert.equal(list.length, 12);
      for (const item of list) {
        assert.equal(typeof item.origin, 'string');
        assert.equal(typeof item.destination, 'string');
        assert.equal(typeof item.km, 'number');
      }
    }
  });
});
