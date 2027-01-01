import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { listRuns, replayRun } from '../api/runs';
import type { OptimizationResponse } from '../types/optimization';
import type { RecordedRun } from '../types/runs';

interface HistoryPageProps {
  onSelectRun: (result: OptimizationResponse) => void;
}

export default function HistoryPage({ onSelectRun }: HistoryPageProps) {
  const [runs, setRuns] = useState<RecordedRun[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);

  const loadHistory = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listRuns({ signal });
      setRuns(data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof ApiError ? err.message : 'Impossible de charger l’historique.');
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHistory(controller.signal);
    return () => controller.abort();
  }, [loadHistory]);

  async function handleReplay(runId: string) {
    setReplayingId(runId);
    setError(null);
    try {
      const replayed = await replayRun(runId);
      setRuns((prev) => [replayed, ...prev]);
      onSelectRun(replayed.result as unknown as OptimizationResponse);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Impossible de rejouer cette exécution.');
    } finally {
      setReplayingId(null);
    }
  }

  return (
    <div className="stack">
      <section aria-labelledby="history-heading">
        <div className="panel-header">
          <div>
            <h2 id="history-heading">Historique des exécutions</h2>
            <p className="muted small-note">
              Exécutions enregistrées associées à votre compte.
            </p>
          </div>
          <button type="button" onClick={() => void loadHistory()} disabled={isLoading}>
            {isLoading ? 'Actualisation…' : 'Actualiser'}
          </button>
        </div>

        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {isLoading ? (
          <p className="muted">Chargement de l’historique…</p>
        ) : runs.length === 0 ? (
          <p className="notice notice-info">
            Aucune exécution enregistrée pour votre compte.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Version moteur</th>
                  <th scope="col" className="num">Coût total</th>
                  <th scope="col">Origine</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const cost = (run.result?.costBreakdown as { total?: number } | undefined)?.total;
                  return (
                    <tr key={run.id}>
                      <td>{new Date(run.created_at).toLocaleString('fr-FR')}</td>
                      <td><code>{run.engine_version}</code></td>
                      <td className="num">{typeof cost === 'number' ? cost.toFixed(1) : '—'}</td>
                      <td>{run.replay_of ? `Rejeu de ${run.replay_of.slice(0, 8)}` : 'Original'}</td>
                      <td>
                        <div className="toolbar" style={{ margin: 0 }}>
                          <button
                            type="button"
                            className="btn-small"
                            onClick={() => onSelectRun(run.result as unknown as OptimizationResponse)}
                          >
                            Voir
                          </button>
                          <button
                            type="button"
                            className="btn-small"
                            disabled={replayingId === run.id}
                            onClick={() => void handleReplay(run.id)}
                          >
                            {replayingId === run.id ? 'Rejeu…' : 'Rejouer'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
