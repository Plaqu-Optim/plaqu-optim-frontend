import { useEffect, useState } from 'react';
import { referenceScenario } from '../../examples/referenceScenario';
import { BLOOD_GROUPS, validateScenario, type ScenarioInput } from '../../types/scenario';

type LotInput = ScenarioInput['lots'][number];
type DemandInput = ScenarioInput['demands'][number];
type DistanceInput = ScenarioInput['distances'][number];

const cloneExample = (): ScenarioInput => structuredClone(referenceScenario);
const pretty = (scenario: ScenarioInput) => JSON.stringify(scenario, null, 2);

export default function ProjectScenarioEditor({ onScenarioReady, onValidatedChange }: {
  onScenarioReady: (scenario: ScenarioInput) => Promise<void>;
  onValidatedChange?: (scenario?: ScenarioInput) => void;
}) {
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
    updateScenario(cloneExample(), 'Exemple A–B–C chargé.');
  }

  async function importFile(file?: File) {
    if (!file) return;
    setJson(await file.text());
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
      setMessage(error instanceof Error ? error.message : 'Le calcul a échoué.');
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

  return <section>
    <h2>Scénario</h2>
    <p>Charge l’exemple A–B–C, modifie les données du formulaire ou importe un scénario JSON complet.</p>
    <div className="scenario-actions">
      <button type="button" onClick={loadExample}>Charger l’exemple A–B–C</button>
      <label className="file-button">Importer un fichier JSON
        <input type="file" accept="application/json,.json" onChange={(event) => void importFile(event.target.files?.[0])} />
      </label>
    </div>

    <div className="form-grid">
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
        <label>Groupe sanguin du lot<select value={lot.category} onChange={(event) => updateLot(index, { category: event.target.value as LotInput['category'] })}>{!scenario.demands.some((demand) => demand.category === lot.category) && <option value={lot.category}>{lot.category} (aucune demande compatible)</option>}{BLOOD_GROUPS.filter((group) => scenario.demands.some((demand) => demand.category === group)).map((group) => <option key={group} value={group}>{group}</option>)}</select></label>
        <label>Quantité<input type="number" min="0" step="1" value={lot.quantity} onChange={(event) => updateLot(index, { quantity: Number(event.target.value) })} /></label>
        <label>Expiration<input type="date" value={lot.expiresOn} onChange={(event) => updateLot(index, { expiresOn: event.target.value })} /></label>
        <button type="button" className="remove-row" aria-label={`Supprimer lot ${lot.id}`} onClick={() => update('lots', scenario.lots.filter((_, i) => i !== index))}>Supprimer</button>
      </div>)}
      <button type="button" onClick={() => update('lots', [...scenario.lots, { id: `lot-${scenario.lots.length + 1}`, hospitalId: '', category: scenario.demands[0]?.category ?? 'O-', quantity: 0, expiresOn: scenario.date }])}>Ajouter un lot</button>
    </fieldset>

    <fieldset><legend>Demandes</legend>
      {scenario.demands.map((demand, index) => <div className="editor-row" key={`demand-${index}`}>
        <label>Hôpital<input value={demand.hospitalId} onChange={(event) => updateDemand(index, { hospitalId: event.target.value })} /></label>
        <label>Groupe sanguin demandé<select value={demand.category} onChange={(event) => updateDemand(index, { category: event.target.value as DemandInput['category'] })}>{!BLOOD_GROUPS.includes(demand.category as typeof BLOOD_GROUPS[number]) && <option value={demand.category}>{demand.category} (ancien scénario)</option>}{BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}</select></label>
        <label>Quantité<input type="number" min="0" step="1" value={demand.quantity} onChange={(event) => updateDemand(index, { quantity: Number(event.target.value) })} /></label>
        <button type="button" className="remove-row" aria-label={`Supprimer demande ${demand.hospitalId} ${demand.category}`} onClick={() => update('demands', scenario.demands.filter((_, i) => i !== index))}>Supprimer</button>
      </div>)}
      <button type="button" onClick={() => update('demands', [...scenario.demands, { hospitalId: '', category: 'O-', quantity: 0 }])}>Ajouter une demande</button>
    </fieldset>

    <fieldset><legend>Distances autorisées (km)</legend>
      {scenario.distances.map((distance, index) => <div className="editor-row" key={`distance-${index}`}>
        <label>Départ<input value={distance.origin} onChange={(event) => updateDistance(index, { origin: event.target.value })} /></label>
        <label>Arrivée<input value={distance.destination} onChange={(event) => updateDistance(index, { destination: event.target.value })} /></label>
        <label>Interdite<input type="checkbox" checked={distance.km === null} onChange={(event) => updateDistance(index, { km: event.target.checked ? null : 0 })} /></label>
        {distance.km !== null && <label>Distance<input type="number" min="0" step="0.1" value={distance.km} onChange={(event) => updateDistance(index, { km: Number(event.target.value) })} /></label>}
        <button type="button" className="remove-row" aria-label={`Supprimer distance ${distance.origin} vers ${distance.destination}`} onClick={() => update('distances', scenario.distances.filter((_, i) => i !== index))}>Supprimer</button>
      </div>)}
      <button type="button" onClick={() => update('distances', [...scenario.distances, { origin: scenario.depot, destination: '', km: 0 }])}>Ajouter une distance</button>
    </fieldset>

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

    <details className="json-details">
      <summary>Importer ou modifier le JSON complet</summary>
      <label className="json-label" htmlFor="scenario-json">Scénario JSON</label>
      <textarea id="scenario-json" spellCheck={false} value={json} onChange={(event) => { setJson(event.target.value); setJsonDirty(true); setErrors([]); setMessage('JSON modifié. Applique-le au formulaire avant le calcul.'); }} />
      <button type="button" onClick={applyJson} disabled={!json.trim() || isSubmitting}>Appliquer le JSON</button>
    </details>

    <button type="button" onClick={() => void validateAndCalculate()} disabled={isSubmitting}>
      {isSubmitting ? 'Calcul en cours…' : 'Valider et calculer'}
    </button>
    {message && <p role="status" className={errors.length ? 'form-message error' : 'form-message'}>{message}</p>}
    {errors.length > 0 && <ul className="validation-errors" aria-label="Erreurs du scénario">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
  </section>;
}
