import { useState } from 'react';
import { referenceScenario } from '../examples/referenceScenario';
import { validateScenario, type ScenarioInput } from '../types/scenario';

export default function ScenarioPage({ onScenarioReady }: { onScenarioReady: (scenario: ScenarioInput) => Promise<void> }) {
  const [json, setJson] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function loadExample() {
    setJson(JSON.stringify(referenceScenario, null, 2));
    setErrors([]);
    setMessage('Exemple A–B–C chargé. Tu peux modifier le JSON puis le valider.');
  }

  async function importFile(file?: File) {
    if (!file) return;
    setJson(await file.text());
    setErrors([]);
    setMessage(`Fichier « ${file.name} » importé. Valide le scénario avant de continuer.`);
  }

  async function validateAndCalculate() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch (error) {
      setErrors([`JSON invalide : ${error instanceof Error ? error.message : 'syntaxe incorrecte'}`]);
      setMessage('');
      return;
    }
    const issues = validateScenario(parsed);
    setErrors(issues);
    if (issues.length) {
      setMessage('Corrige les erreurs indiquées avant de continuer.');
      return;
    }
    setMessage('Scénario valide. Calcul en cours…');
    setIsSubmitting(true);
    try {
      await onScenarioReady(parsed as ScenarioInput);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Le calcul a échoué.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return <section>
    <h2>Scénario</h2>
    <p>Charge l’exemple A–B–C ou importe un scénario JSON. Tu peux ensuite modifier les données ici.</p>
    <div className="scenario-actions">
      <button type="button" onClick={loadExample}>Charger l’exemple A–B–C</button>
      <label className="file-button">Importer un fichier JSON
        <input type="file" accept="application/json,.json" onChange={(event) => void importFile(event.target.files?.[0])} />
      </label>
    </div>
    <label className="json-label" htmlFor="scenario-json">Scénario JSON</label>
    <textarea id="scenario-json" spellCheck={false} value={json} onChange={(event) => { setJson(event.target.value); setErrors([]); setMessage(''); }} placeholder="Charge l’exemple ou colle ici un objet JSON de scénario." />
    <button type="button" onClick={() => void validateAndCalculate()} disabled={!json.trim() || isSubmitting}>
      {isSubmitting ? 'Calcul en cours…' : 'Valider et calculer'}
    </button>
    {message && <p role="status" className={errors.length ? 'form-message error' : 'form-message'}>{message}</p>}
    {errors.length > 0 && <ul className="validation-errors" aria-label="Erreurs du scénario">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
  </section>;
}
