import { useEffect, useRef, useState } from 'react';
import { NetworkArt } from '../../components/layout/NetworkArt';
import { referenceScenario } from '../../examples/referenceScenario';
import { GroupOptions } from './GroupOptions';
import { validateScenario, type ScenarioInput } from '../../types/scenario';

type LotInput = ScenarioInput['lots'][number];
type DemandInput = ScenarioInput['demands'][number];
type DistanceInput = ScenarioInput['distances'][number];

const cloneExample = (): ScenarioInput => structuredClone(referenceScenario);
const pretty = (scenario: ScenarioInput) => JSON.stringify(scenario, null, 2);

export default function ProjectScenarioEditor({ onScenarioReady, onValidatedChange }: {
  onScenarioReady: (scenario: ScenarioInput) => Promise<void>;
  onValidatedChange?: (scenario?: ScenarioInput) => void;
}) {
  const distancePanel = useRef<HTMLDetailsElement>(null);
  const jsonPanel = useRef<HTMLDetailsElement>(null);
  const [scenario, setScenario] = useState<ScenarioInput>(cloneExample);
  const [json, setJson] = useState(() => pretty(referenceScenario));
  const [jsonDirty, setJsonDirty] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('Exemple A–B–C chargé. Modifie les champs ou importe un autre scénario.');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    onValidatedChange?.(!jsonDirty && validateScenario(scenario).length === 0 ? scenario : undefined);
  }, [scenario, jsonDirty, onValidatedChange]);

  function updateScenario(next: ScenarioInput, notice = '') {
    setScenario(next);
    setJson(pretty(next));
    setJsonDirty(false);
    setErrors([]);
    setMessage(notice);
  }

  function update<K extends keyof ScenarioInput>(key: K, value: ScenarioInput[K]) {
    updateScenario({ ...scenario, [key]: value }, 'Modifications prêtes. Valide le scénario avant le calcul.');
  }

  function loadExample() {
    if (distancePanel.current) distancePanel.current.open = true;
    updateScenario(cloneExample(), 'Exemple A–B–C chargé.');
  }

  async function importFile(file?: File) {
    if (!file) return;
    try {
      setJson(await file.text());
    } catch {
      setMessage('');
      setErrors(['Impossible de lire ce fichier.']);
      return;
    }
    if (jsonPanel.current) jsonPanel.current.open = true;
    setJsonDirty(true);
    setErrors([]);
    setMessage(`Fichier « ${file.name} » importé. Clique sur « Appliquer le JSON » pour charger ses champs.`);
  }

  function applyJson() {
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
      setMessage('Corrige les erreurs JSON avant de charger les champs.');
      return;
    }
    if (jsonPanel.current) jsonPanel.current.open = false;
    if (distancePanel.current) distancePanel.current.open = (parsed as ScenarioInput).distances.length <= 8;
    updateScenario(parsed as ScenarioInput, 'JSON valide et chargé dans le formulaire.');
  }

  async function validateAndCalculate() {
    if (jsonDirty) {
      setErrors(['Applique d’abord les changements JSON au formulaire.']);
      setMessage('');
      return;
    }
    const issues = validateScenario(scenario);
    setErrors(issues);
    if (issues.length) {
      setMessage('Corrige les erreurs indiquées avant le calcul.');
      return;
    }
    setMessage('Scénario valide. Calcul en cours…');
    setIsSubmitting(true);
    try {
      await onScenarioReady(scenario);
    } catch (error) {
      setMessage('');
      setErrors([error instanceof Error ? error.message : 'Le calcul a échoué.']);
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateLot(index: number, patch: Partial<LotInput>) {
    update('lots', scenario.lots.map((lot, i) => i === index ? { ...lot, ...patch } : lot));
  }
  function updateDemand(index: number, patch: Partial<DemandInput>) {
    update('demands', scenario.demands.map((demand, i) => i === index ? { ...demand, ...patch } : demand));
  }
  function updateDistance(index: number, patch: Partial<DistanceInput>) {
    update('distances', scenario.distances.map((distance, i) => i === index ? { ...distance, ...patch } : distance));
  }

  return <section className="project-panel">
    <div className="scenario-hero">
      <div>
        <span className="eyebrow">Réseau hospitalier</span>
        <h2>Vue du scénario</h2>
        <dl className="scenario-counts">
          {([['Hôpitaux', scenario.hospitals.length], ['Lots', scenario.lots.length],
            ['Demandes', scenario.demands.length], ['Liaisons', scenario.distances.filter(d => d.km !== null).length]] as const)
            .map(([label, total]) => <div key={label}><dt>{label}</dt><dd>{total}</dd></div>)}
        </dl>
      </div>
      <NetworkArt />
    </div>
    <div className="scenario-actions">
      <label className="file-button">
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M10 13V2m-5 5 5-5 5 5M3 12v5h14v-5"/></svg>
        Importer un fichier JSON
        <input type="file" accept="application/json,.json" disabled={isSubmitting} onChange={event => {
          void importFile(event.target.files?.[0]);
          event.target.value = '';
        }} />
      </label>
      <button type="button" disabled={isSubmitting} onClick={loadExample}>Charger l’exemple A–B–C</button>
      <button type="button" className="primary run-button" onClick={() => void validateAndCalculate()}
        disabled={isSubmitting || jsonDirty}>
        {isSubmitting ? 'Calcul en cours…' : 'Valider et calculer'}
      </button>
    </div>
    {message && <p role="status" className={errors.length ? 'form-message error' : 'form-message'}>{message}</p>}
    {errors.length > 0 && <ul role="alert" className="validation-errors" aria-label="Erreurs du scénario">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
    <details ref={jsonPanel} className="json-details">
      <summary>Importer ou modifier le JSON complet</summary>
      <label className="json-label" htmlFor="scenario-json">Scénario JSON</label>
      <textarea id="scenario-json" spellCheck={false} value={json} onChange={(event) => { setJson(event.target.value); setJsonDirty(true); setErrors([]); setMessage('JSON modifié. Applique-le au formulaire avant le calcul.'); }} />
      <button type="button" className="primary" onClick={applyJson} disabled={!json.trim() || isSubmitting}>Appliquer le JSON</button>
      {jsonDirty && <button type="button" onClick={() => updateScenario(scenario, 'Formulaire conservé.')}>Annuler les changements JSON</button>}
    </details>

    <fieldset className="editor-fields" disabled={isSubmitting || jsonDirty}>
      <legend className="sr-only">Configuration du scénario</legend>
      <div className="form-grid general-fields">
        <label>Date du scénario<input type="date" value={scenario.date} onChange={(event) => update('date', event.target.value)} /></label>
        <label>Identifiant du dépôt<input value={scenario.depot} onChange={(event) => update('depot', event.target.value)} /></label>
        <label>Capacité du véhicule<input type="number" min="1" step="1" value={scenario.vehicleCapacity} onChange={(event) => update('vehicleCapacity', Number(event.target.value))} /></label>
      </div>

      <fieldset><legend>Hôpitaux</legend>
        {scenario.hospitals.map((hospital, index) => <div className="editor-row" key={`hospital-${index}`}>
          <label>Identifiant<input value={hospital.id} onChange={(event) => update('hospitals', scenario.hospitals.map((item, i) => i === index ? { ...item, id: event.target.value } : item))} /></label>
          <label>Nom (facultatif)<input value={hospital.name ?? ''} onChange={(event) => update('hospitals', scenario.hospitals.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></label>
          <button type="button" className="remove-row" aria-label={`Supprimer hôpital ${hospital.id}`} onClick={() => update('hospitals', scenario.hospitals.filter((_, i) => i !== index))}>Supprimer</button>
        </div>)}
        <button type="button" onClick={() => update('hospitals', [...scenario.hospitals, { id: `H${scenario.hospitals.length + 1}` }])}>Ajouter un hôpital</button>
      </fieldset>

      <fieldset><legend>Lots disponibles</legend>
        <p>Compatibilité simplifiée du projet : un lot ne peut couvrir qu’une demande du même groupe sanguin ABO/Rhésus.</p>
        {scenario.lots.map((lot, index) => <div className="editor-row" key={`lot-${index}`}>
          <label>ID du lot<input value={lot.id} onChange={(event) => updateLot(index, { id: event.target.value })} /></label>
          <label>Hôpital<input value={lot.hospitalId} onChange={(event) => updateLot(index, { hospitalId: event.target.value })} /></label>
          <label>Groupe sanguin du lot<select value={lot.category} onChange={(event) => updateLot(index, { category: event.target.value as LotInput['category'] })}><GroupOptions current={lot.category} requested={scenario.demands.map(d => d.category)} /></select></label>
          <label>Quantité<input type="number" min="0" step="1" value={lot.quantity} onChange={(event) => updateLot(index, { quantity: Number(event.target.value) })} /></label>
          <label>Expiration<input type="date" value={lot.expiresOn} onChange={(event) => updateLot(index, { expiresOn: event.target.value })} /></label>
          <button type="button" className="remove-row" aria-label={`Supprimer lot ${lot.id}`} onClick={() => update('lots', scenario.lots.filter((_, i) => i !== index))}>Supprimer</button>
        </div>)}
        <button type="button" onClick={() => update('lots', [...scenario.lots, { id: `lot-${scenario.lots.length + 1}`, hospitalId: '', category: scenario.demands[0]?.category ?? 'O-', quantity: 0, expiresOn: scenario.date }])}>Ajouter un lot</button>
      </fieldset>

      <fieldset><legend>Demandes</legend>
        {scenario.demands.map((demand, index) => <div className="editor-row" key={`demand-${index}`}>
          <label>Hôpital<input value={demand.hospitalId} onChange={(event) => updateDemand(index, { hospitalId: event.target.value })} /></label>
          <label>Groupe sanguin demandé<select value={demand.category} onChange={(event) => updateDemand(index, { category: event.target.value as DemandInput['category'] })}><GroupOptions current={demand.category} /></select></label>
          <label>Quantité<input type="number" min="0" step="1" value={demand.quantity} onChange={(event) => updateDemand(index, { quantity: Number(event.target.value) })} /></label>
          <button type="button" className="remove-row" aria-label={`Supprimer demande ${demand.hospitalId} ${demand.category}`} onClick={() => update('demands', scenario.demands.filter((_, i) => i !== index))}>Supprimer</button>
        </div>)}
        <button type="button" onClick={() => update('demands', [...scenario.demands, { hospitalId: '', category: 'O-', quantity: 0 }])}>Ajouter une demande</button>
      </fieldset>

      <details className="distances-panel" ref={distancePanel} open>
      <summary>Distances autorisées (km) · {scenario.distances.length} liaisons</summary>
      <fieldset><legend className="sr-only">Distances autorisées (km)</legend>
        {scenario.distances.map((distance, index) => <div className="editor-row" key={`distance-${index}`}>
          <label>Départ<input value={distance.origin} onChange={(event) => updateDistance(index, { origin: event.target.value })} /></label>
          <label>Arrivée<input value={distance.destination} onChange={(event) => updateDistance(index, { destination: event.target.value })} /></label>
          <label>Interdite<input type="checkbox" checked={distance.km === null} onChange={(event) => updateDistance(index, { km: event.target.checked ? null : 0 })} /></label>
          {distance.km !== null && <label>Distance<input type="number" min="0" step="0.1" value={distance.km} onChange={(event) => updateDistance(index, { km: Number(event.target.value) })} /></label>}
          <button type="button" className="remove-row" aria-label={`Supprimer distance ${distance.origin} vers ${distance.destination}`} onClick={() => update('distances', scenario.distances.filter((_, i) => i !== index))}>Supprimer</button>
        </div>)}
        <button type="button" onClick={() => update('distances', [...scenario.distances, { origin: scenario.depot, destination: '', km: 0 }])}>Ajouter une distance</button>
      </fieldset>

      </details>
      <fieldset><legend>Paramètres du calcul</legend>
        <div className="form-grid">
          <label>Coût par km<input type="number" min="0" step="0.1" value={scenario.costParameters.perKm} onChange={(event) => update('costParameters', { ...scenario.costParameters, perKm: Number(event.target.value) })} /></label>
          <label>Pénalité par unité manquante<input type="number" min="0" step="0.1" value={scenario.costParameters.perShortage} onChange={(event) => update('costParameters', { ...scenario.costParameters, perShortage: Number(event.target.value) })} /></label>
          <label>Pénalité par unité périmée<input type="number" min="0" step="0.1" value={scenario.costParameters.perExpired} onChange={(event) => update('costParameters', { ...scenario.costParameters, perExpired: Number(event.target.value) })} /></label>
          <label>Itérations max.<input type="number" min="1" step="1" value={scenario.searchParameters.maxIterations} onChange={(event) => update('searchParameters', { ...scenario.searchParameters, maxIterations: Number(event.target.value) })} /></label>
          <label>Itérations sans amélioration<input type="number" min="1" step="1" value={scenario.searchParameters.maxWithoutImprovement} onChange={(event) => update('searchParameters', { ...scenario.searchParameters, maxWithoutImprovement: Number(event.target.value) })} /></label>
          <label>Durée tabou<input type="number" min="1" step="1" value={scenario.searchParameters.tabuTenure} onChange={(event) => update('searchParameters', { ...scenario.searchParameters, tabuTenure: Number(event.target.value) })} /></label>
        </div>
      </fieldset>

    </fieldset>
    <button type="button" className="primary bottom-run" onClick={() => void validateAndCalculate()} disabled={isSubmitting || jsonDirty}>
      {isSubmitting ? 'Calcul en cours…' : 'Calculer la tournée'}
    </button>
  </section>;
}
