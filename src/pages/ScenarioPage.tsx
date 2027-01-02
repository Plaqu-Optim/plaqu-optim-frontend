import { useEffect, useMemo, useRef, useState } from 'react';
import { API_URL, ApiError, getHealth } from '../api/client';
import { createRun } from '../api/runs';
import type { OptimizationResponse, ScenarioRequest } from '../types/optimization';
import type { ScenarioInput } from '../types/scenario';
import ProjectScenarioEditor from '../features/workflow/ProjectScenarioEditor';
import {
  PROVISIONAL_ABC_SCENARIO_TEMPLATE,
  PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE,
  REFERENCE_PLAN_BENCHMARK,
} from '../features/workflow/referenceScenarios';
import { ScenarioConfigForm } from '../features/workflow/ScenarioConfigForm';
import { validateScenarioJson } from '../features/workflow/validation';
import { comparisonInput } from '../features/workflow/comparisonInput';

export interface ScenarioPageProps {
  scenarioText?: string;
  onScenarioTextChange?: (nextText: string) => void;
  onOptimizationSuccess?: (result: OptimizationResponse) => void;
  onComparisonInput?: (input?: ScenarioInput | ScenarioRequest) => void;
}

type HealthState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ok'; message: string }
  | { status: 'error'; message: string };

type EditorMode = 'project' | 'form' | 'json';

export default function ScenarioPage({
  scenarioText: controlledText,
  onScenarioTextChange,
  onOptimizationSuccess,
  onComparisonInput,
}: ScenarioPageProps) {
  const [localText, setLocalText] = useState<string>('');
  const scenarioText = controlledText ?? localText;
  const setScenarioText = (next: string) => {
    if (onScenarioTextChange) onScenarioTextChange(next);
    else setLocalText(next);
  };

  const [editorMode, setEditorMode] = useState<EditorMode>(() => scenarioText ? 'form' : 'project');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [lastSuccessNote, setLastSuccessNote] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState>({ status: 'idle' });

  // Verrou synchrone pour empêcher tout double envoi même sur deux clics rapprochés.
  const submitLockRef = useRef(false);

  const [projectInput, setProjectInput] = useState<ScenarioInput>();
  const activeInput = useMemo(() => editorMode === 'project' ? projectInput : comparisonInput(scenarioText),
    [editorMode, projectInput, scenarioText]);
  useEffect(() => { onComparisonInput?.(activeInput); }, [activeInput, onComparisonInput]);

  function loadTemplate(template: unknown) {
    setScenarioText(JSON.stringify(template, null, 2));
    setEditorMode('form');
    setValidationErrors([]);
    setApiError(null);
    setLastSuccessNote(null);
  }

  async function submitProjectScenario(scenario: ScenarioInput) {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    try {
      const run = await createRun(scenario);
      onOptimizationSuccess?.(run.result as OptimizationResponse);
    } finally {
      submitLockRef.current = false;
    }
  }

  async function handleCheckHealth() {
    setHealth({ status: 'checking' });
    try {
      const result = await getHealth();
      setHealth({ status: 'ok', message: `Backend accessible (status : ${result.status}).` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      setHealth({ status: 'error', message });
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setApiError(null);
    setLastSuccessNote(null);

    const validation = validateScenarioJson(scenarioText);
    if (!validation.valid || !validation.scenario) {
      setValidationErrors(validation.errors);
      return;
    }

    setValidationErrors([]);
    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const run = await createRun(validation.scenario);
      setLastSuccessNote('Calcul reçu depuis le backend. Consultez l’onglet Résultats.');
      onOptimizationSuccess?.(run.result as OptimizationResponse);
    } catch (err) {
      // Les valeurs saisies dans scenarioText sont volontairement conservées en cas d'erreur.
      if (err instanceof ApiError) {
        setApiError(err.message);
      } else {
        setApiError(err instanceof Error ? err.message : 'Erreur inattendue lors du calcul.');
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="stack">
      <section className="scenario-workspace" aria-label="Scénario">
        <div className="tool-row">
          <div className="mode-switch" role="tablist" aria-label="Mode d’édition du scénario">
            {([['project', 'Éditeur du projet'], ['form', 'Formulaire structuré'], ['json', 'JSON brut']] as const)
              .map(([mode, label]) => <button key={mode} type="button" role="tab"
                aria-selected={editorMode === mode} onClick={() => setEditorMode(mode)}>{label}</button>)}
          </div>
          <button type="button" className="health-check" title={API_URL || 'Proxy local Vite'}
            onClick={handleCheckHealth} disabled={health.status === 'checking'}>
            {health.status === 'checking' ? 'Vérification…' : 'Tester /health'}
          </button>
        </div>
        {health.status === 'ok' && <p className="notice notice-success" role="status">{health.message}</p>}
        {health.status === 'error' && <p className="notice notice-error" role="alert">{health.message}</p>}
        <div className="templates">
          <details className="scenario-help">
            <summary>Guide de calcul</summary>
            <ol className="stepper" aria-label="Étapes du calcul">
              <li className={health.status === 'ok' ? 'done' : ''}>1. Connexion /health</li>
              <li className={activeInput ? 'done' : ''}>2. Préparer le scénario</li>
              <li className={isSubmitting ? 'active' : ''}>3. Lancer le calcul</li>
              <li>4. Examiner la tournée et les besoins non couverts</li>
            </ol>
            <p>Après un import, cliquez sur « Appliquer le JSON » avant de lancer le calcul.
              Les autres exemples ouvrent le formulaire structuré. Revenez à l’éditeur pour retrouver votre scénario.</p>
          </details>
          <span>Autres exemples</span>
          <button type="button" onClick={() => loadTemplate(PROVISIONAL_ABC_SCENARIO_TEMPLATE)}
            disabled={isSubmitting}>Charger scénario A → B → C (provisoire)</button>
          <button type="button" onClick={() => loadTemplate(PROVISIONAL_PARTIAL_SCENARIO_TEMPLATE)}
            disabled={isSubmitting}>Charger demande partielle (provisoire)</button>
        </div>
        <div hidden={editorMode !== 'project'} className="project-editor">
          <ProjectScenarioEditor onScenarioReady={submitProjectScenario} onValidatedChange={setProjectInput} />
        </div>

        <form onSubmit={handleSubmit} noValidate hidden={editorMode === 'project'}>
          {editorMode === 'form' ? (
            <ScenarioConfigForm
              scenarioText={scenarioText}
              onScenarioTextChange={setScenarioText}
              disabled={isSubmitting}
            />
          ) : (
            <div>
              <label htmlFor="raw-scenario-json" className="field-label">
                Scénario JSON envoyé à <code>POST {API_URL}/runs</code> ou à <code>/compare</code>
              </label>
              <textarea
                id="raw-scenario-json"
                className="code-input"
                rows={14}
                value={scenarioText}
                onChange={(e) => setScenarioText(e.target.value)}
                placeholder='Cliquez sur "Charger scénario A → B → C (provisoire)" ou collez un scénario JSON valide…'
                spellCheck={false}
                aria-invalid={validationErrors.length > 0}
              />
            </div>
          )}

          {validationErrors.length > 0 && (
            <div className="notice notice-error" role="alert">
              <strong>Entrée invalide ou incomplète — calcul non envoyé :</strong>
              <ul>
                {validationErrors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {apiError && (
            <div className="notice notice-error" role="alert">
              <strong>Erreur lors de l’appel API :</strong> {apiError}
              <p className="small-note">Votre saisie a été conservée.</p>
            </div>
          )}

          {lastSuccessNote && (
            <p className="notice notice-success" role="status">{lastSuccessNote}</p>
          )}

          <div className="form-actions">
            <button type="submit" className="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Calcul en cours…' : 'Lancer le calcul'}
            </button>
            <span className="muted small-note">
              Aucun résultat fictif n’est affiché si l’API échoue.
            </span>
          </div>
        </form>
      </section>

      <section aria-labelledby="ref-scenario-heading" className="panel-subtle">
        <h3 id="ref-scenario-heading">
          Repère du scénario de référence A → B → C (non calculé)
        </h3>
        <p className="muted small-note">
          Valeurs de référence issues de <code>docs/architecture.md</code>, conservées séparément
          des résultats réels du moteur.
        </p>
        <ul className="benchmark-list">
          <li>Tournée imposée : <strong>{REFERENCE_PLAN_BENCHMARK.route.join(' → ')}</strong></li>
          <li>Capacité véhicule : <strong>{REFERENCE_PLAN_BENCHMARK.vehicleCapacity}</strong></li>
          {REFERENCE_PLAN_BENCHMARK.operations.map((op) => (
            <li key={op.hospital}>
              Chez <strong>{op.hospital}</strong> : {op.description} (charge :{' '}
              <strong>{op.loadTrace}</strong>)
            </li>
          ))}
          <li>
            Distance : <strong>{REFERENCE_PLAN_BENCHMARK.totalDistanceKm} km</strong>
            {' · '}Coût :{' '}
            <strong>
              {REFERENCE_PLAN_BENCHMARK.travelCost} + {REFERENCE_PLAN_BENCHMARK.shortagePenalty} +{' '}
              {REFERENCE_PLAN_BENCHMARK.expirationPenalty} = {REFERENCE_PLAN_BENCHMARK.totalCost}{' '}
              pts
            </strong>
            {' · '}Sans partage :{' '}
            <strong>{REFERENCE_PLAN_BENCHMARK.withoutSharingCost} pts</strong>
          </li>
        </ul>
      </section>
    </div>
  );
}
