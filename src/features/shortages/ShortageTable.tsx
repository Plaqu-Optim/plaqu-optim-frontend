import { useState } from 'react';
import type { ParsedDiagnostic, Shortage, ShortageFilterStatus } from './types';
import {
  coverageStatusLabel,
  formatQuantity,
  groupShortagesByHospital,
  summarizeShortages,
} from './shortageUtils';

export interface ShortageTableProps {
  shortages: Shortage[] | null | undefined;
  /** Indique si un calcul API a effectivement fourni la liste (évite de confondre "absent" et "0 déficit"). */
  hasData?: boolean;
  /** Diagnostics éventuels retournés au niveau global de la réponse API. */
  globalDiagnostics?: ParsedDiagnostic[];
  /** Nombre d'entrées ignorées si la réponse API contenait des éléments malformés. */
  ignoredEntriesCount?: number;
}

export function ShortageTable({
  shortages,
  hasData = true,
  globalDiagnostics = [],
  ignoredEntriesCount = 0,
}: ShortageTableProps) {
  const [statusFilter, setStatusFilter] = useState<ShortageFilterStatus>('all');
  const [hospitalFilter, setHospitalFilter] = useState<string>('all');

  if (!hasData || shortages == null) {
    return (
      <section aria-labelledby="shortages-heading" className="panel">
        <h3 id="shortages-heading">Besoins non couverts (F9)</h3>
        <p className="muted">
          Aucune donnée de déficit fournie pour le moment. Les quantités livrées, les restes non
          couverts et les éventuels diagnostics apparaîtront uniquement à partir de la réponse
          réelle du backend.
        </p>
        {globalDiagnostics.length > 0 && (
          <div className="notice notice-info">
            <strong>Diagnostics globaux fournis par le moteur :</strong>
            <ul>
              {globalDiagnostics.map((d, idx) => (
                <li key={idx}>
                  {d.hospital || d.category
                    ? `${[d.hospital, d.category].filter(Boolean).join(' · ')} — `
                    : ''}
                  {d.text}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  if (shortages.length === 0) {
    return (
      <section aria-labelledby="shortages-heading" className="panel">
        <h3 id="shortages-heading">Besoins non couverts (F9)</h3>
        <p>{ignoredEntriesCount > 0
          ? 'Les déficits ne peuvent pas être déterminés à partir des entrées invalides.'
          : 'Aucun déficit restant signalé dans la réponse.'}</p>
        {ignoredEntriesCount > 0 && (
          <p className="notice notice-warning" role="alert">
            {ignoredEntriesCount} entrée(s) invalide(s) dans <code>remainingShortages</code> ont été ignorées.
          </p>
        )}
        {globalDiagnostics.length > 0 && (
          <div className="notice notice-info">
            <strong>Diagnostics globaux fournis par le moteur :</strong>
            <ul>
              {globalDiagnostics.map((d, idx) => (
                <li key={idx}>{d.text}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  const summary = summarizeShortages(shortages);
  const allGroups = groupShortagesByHospital(shortages);
  const hospitalOptions = allGroups.map((g) => g.hospital);
  const effectiveHospitalFilter =
    hospitalFilter !== 'all' && !hospitalOptions.includes(hospitalFilter) ? 'all' : hospitalFilter;

  const groups = groupShortagesByHospital(shortages, {
    statusFilter,
    hospitalFilter: effectiveHospitalFilter,
  });

  const hasAnyEngineExplanation = summary.withDiagnosticCount > 0 || globalDiagnostics.length > 0;
  const hasCandidateRejectionNote =
    allGroups.some((g) => g.rows.some((r) => r.hasCandidateRejection)) ||
    globalDiagnostics.some((d) => d.candidateRejected);

  return (
    <section aria-labelledby="shortages-heading" className="panel">
      <div className="panel-header">
        <h3 id="shortages-heading">Besoins non couverts par hôpital et catégorie (F9)</h3>
        <span className="badge">{summary.totalRows} ligne(s)</span>
      </div>

      <dl className="kpi-grid kpi-grid-compact">
        <div className="kpi-card">
          <dt>Besoins concernés par un déficit initial ou restant</dt>
          <dd>{summary.concernedCount}</dd>
        </div>
        <div className="kpi-card">
          <dt>Total initial</dt>
          <dd>{formatQuantity(summary.totalInitial)}</dd>
        </div>
        <div className="kpi-card">
          <dt>Total livré</dt>
          <dd>{formatQuantity(summary.totalDelivered)}</dd>
        </div>
        <div className="kpi-card">
          <dt>Total restant</dt>
          <dd>{formatQuantity(summary.totalRemaining)}</dd>
        </div>
        <div className="kpi-card">
          <dt>Partiels / Non couverts</dt>
          <dd>{summary.partialCount} / {summary.uncoveredCount}</dd>
        </div>
        <div className="kpi-card">
          <dt>Couverts</dt>
          <dd>{summary.coveredCount}</dd>
        </div>
        {summary.unknownCount > 0 && (
          <div className="kpi-card"><dt>Couverture indéterminée</dt><dd>{summary.unknownCount}</dd></div>
        )}
        {summary.invalidCount > 0 && (
          <div className="kpi-card"><dt>Données invalides</dt><dd>{summary.invalidCount}</dd></div>
        )}
        <div className="kpi-card">
          <dt>Lignes avec diagnostic</dt>
          <dd>{summary.withDiagnosticCount} / {summary.totalRows}</dd>
        </div>
      </dl>

      {!hasAnyEngineExplanation && (
        <p className="notice notice-info">
          Aucun diagnostic explicatif n’a été fourni par le moteur/backend dans cette réponse.
          Les quantités disponibles restent affichées ; aucune cause n’est inventée.
        </p>
      )}

      {hasCandidateRejectionNote ? (
        <p className="notice notice-warning">
          <strong>Distinction importante :</strong> un ou plusieurs diagnostics concernent un{' '}
          <em>transfert candidat rejeté</em>. Cela ne prouve pas que l’ensemble du scénario est
          impossible à résoudre.
        </p>
      ) : (
        <p className="muted small-note">
          Rappel : le rejet d’un transfert candidat ne constitue jamais à lui seul la preuve qu’un
          scénario entier est impossible.
        </p>
      )}

      {globalDiagnostics.length > 0 && (
        <div className="notice notice-info">
          <strong>Diagnostics globaux fournis par le moteur :</strong>
          <ul>
            {globalDiagnostics.map((d, idx) => (
              <li key={idx}>
                {d.hospital || d.category
                  ? `${[d.hospital, d.category].filter(Boolean).join(' · ')} — `
                  : ''}
                {d.text}
                {d.candidateRejected ? ' (candidat rejeté)' : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {ignoredEntriesCount > 0 && (
        <p className="notice notice-warning" role="alert">
          {ignoredEntriesCount} entrée(s) invalide(s) dans <code>remainingShortages</code> ont été ignorées.
        </p>
      )}

      <div className="filter-bar" role="group" aria-label="Filtrer les besoins non couverts">
        <label className="filter-control">
          <span>Hôpital</span>
          <select
            value={effectiveHospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
          >
            <option value="all">Tous les hôpitaux</option>
            {hospitalOptions.map((hospital) => (
              <option key={hospital} value={hospital}>
                {hospital}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-control">
          <span>Statut</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ShortageFilterStatus)}
          >
            <option value="all">Tous</option>
            <option value="unmet">Partiels / Non couverts / Indéterminés</option>
            <option value="covered">Couverts (restant = 0)</option>
            <option value="partial">Partiellement couverts</option>
            <option value="uncovered">Non couverts</option>
            <option value="unknown">Couverture indéterminée</option>
            <option value="no_diagnostic">Sans diagnostic fourni</option>
          </select>
        </label>
      </div>

      {groups.length === 0 ? (
        <p className="muted">Aucune ligne ne correspond aux filtres sélectionnés.</p>
      ) : (
        groups.map((group) => (
          <div key={group.hospital} className="shortage-group">
            <div className="shortage-group-header">
              <h4>Hôpital {group.hospital}</h4>
              <span className="shortage-group-summary">
                Initial : <strong>{formatQuantity(group.initialTotal)}</strong>
                {' · '}Livré : <strong>{formatQuantity(group.deliveredTotal)}</strong>
                {' · '}Restant : <strong>{formatQuantity(group.remainingTotal)}</strong>
              </span>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <caption>Détail des besoins pour l’hôpital {group.hospital}</caption>
                <thead>
                  <tr>
                    <th scope="col">Catégorie</th>
                    <th scope="col" className="num">Déficit initial</th>
                    <th scope="col" className="num">Livré</th>
                    <th scope="col" className="num">Restant</th>
                    <th scope="col">Statut</th>
                    <th scope="col">Explication fournie par le moteur</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <tr key={`${group.hospital}\0${row.category}\0${row.rawIndex}`}>
                      <td>{row.category}</td>
                      <td className="num">{formatQuantity(row.initialShortage)}</td>
                      <td className="num">{formatQuantity(row.delivered)}</td>
                      <td className="num">{formatQuantity(row.remaining)}</td>
                      <td>
                        <span className={`status-pill status-${row.status}`}>
                          {coverageStatusLabel(row.status)}
                        </span>
                      </td>
                      <td>
                        {row.explanations.length > 0 ? (
                          <ul className="explanation-list">
                            {row.explanations.map((text, idx) => (
                              <li key={idx}>{text}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="muted">Aucun diagnostic fourni par le moteur.</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      <p className="footnote muted">
        Le déficit initial est le besoin restant après réservation locale, avant transferts.
        « Livré » désigne les unités transférées vers ce besoin. Les besoins couverts localement
        peuvent donc afficher zéro pour ces deux quantités.
        « — » indique une donnée absente ou invalide.
      </p>
    </section>
  );
}
