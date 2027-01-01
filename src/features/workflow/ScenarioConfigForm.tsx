import type { ScenarioDemand, ScenarioLot, ScenarioRequest } from '../../types/optimization';
import { BLOOD_GROUPS } from '../../types/scenario';
import { normalizeDemands, normalizeLots, parseScenarioForForm } from './resultUtils';

export interface ScenarioConfigFormProps {
  scenarioText: string;
  onScenarioTextChange: (nextText: string) => void;
  disabled?: boolean;
}

function parseOptionalNumber(raw: string): number | undefined {
  if (raw.trim() === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : Number.NaN;
}

function writeScenario(
  scenario: ScenarioRequest,
  onChange: (nextText: string) => void,
) {
  onChange(JSON.stringify(scenario, null, 2));
}

export function ScenarioConfigForm({
  scenarioText,
  onScenarioTextChange,
  disabled = false,
}: ScenarioConfigFormProps) {
  const scenario = parseScenarioForForm(scenarioText);

  if (!scenario) {
    return (
      <div className="notice notice-info">
        Chargez un gabarit (A-B-C ou partiel) ou corrigez la syntaxe dans l’onglet{' '}
        <strong>JSON brut</strong> pour utiliser le formulaire structuré.
      </div>
    );
  }

  const hospitals = Array.isArray(scenario.hospitals)
    ? scenario.hospitals.map((h) => (typeof h === 'string' ? h : JSON.stringify(h)))
    : [];
  const lots = normalizeLots(scenario.lots);
  const demands = normalizeDemands(scenario.demands);
  const compatibleLotGroups = BLOOD_GROUPS.filter((group) => demands.some((demand) => demand.category === group));
  const costParameters =
    scenario.costParameters && typeof scenario.costParameters === 'object'
      ? scenario.costParameters
      : {};
  const searchParameters =
    scenario.searchParameters && typeof scenario.searchParameters === 'object'
      ? scenario.searchParameters
      : {};

  function updateField<K extends keyof ScenarioRequest>(key: K, value: ScenarioRequest[K]) {
    writeScenario({ ...scenario!, [key]: value }, onScenarioTextChange);
  }

  function updateCostParam(key: string, value: number | undefined) {
    const next = { ...costParameters };
    if (value === undefined) delete next[key];
    else next[key] = value;
    updateField('costParameters', next);
  }

  function updateSearchParam(key: string, value: number | undefined) {
    const next = { ...searchParameters };
    if (value === undefined) delete next[key];
    else next[key] = value;
    updateField('searchParameters', next);
  }

  function updateLot(index: number, patch: Partial<ScenarioLot>) {
    const next = lots.map((lot, idx) => (idx === index ? { ...lot, ...patch } : lot));
    updateField('lots', next);
  }

  function addLot() {
    const defaultHospital = hospitals[0] ?? '';
    updateField('lots', [
      ...lots,
      { id: `lot-${lots.length + 1}`, hospital: defaultHospital, category: 'O-', quantity: 1, expiresInDays: 1 },
    ]);
  }

  function removeLot(index: number) {
    updateField('lots', lots.filter((_, idx) => idx !== index));
  }

  function updateDemand(index: number, patch: Partial<ScenarioDemand>) {
    const next = demands.map((d, idx) => (idx === index ? { ...d, ...patch } : d));
    updateField('demands', next);
  }

  function addDemand() {
    const defaultHospital = hospitals[0] ?? '';
    updateField('demands', [
      ...demands,
      { hospital: defaultHospital, category: 'O-', quantity: 1 },
    ]);
  }

  function removeDemand(index: number) {
    updateField('demands', demands.filter((_, idx) => idx !== index));
  }

  return (
    <div className="config-form">
      <fieldset disabled={disabled} className="form-section">
        <legend>Paramètres généraux</legend>
        <div className="form-grid">
          <label>
            <span>Date</span>
            <input
              type="date"
              value={typeof scenario.date === 'string' ? scenario.date : ''}
              onChange={(e) => updateField('date', e.target.value)}
            />
          </label>
          <label>
            <span>Dépôt</span>
            <input
              type="text"
              value={typeof scenario.depot === 'string' ? scenario.depot : ''}
              onChange={(e) => updateField('depot', e.target.value)}
              placeholder="O"
            />
          </label>
          <label>
            <span>Hôpitaux (séparés par des virgules)</span>
            <input
              type="text"
              value={hospitals.join(', ')}
              onChange={(e) => {
                const list = e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter((s) => s.length > 0);
                updateField('hospitals', list);
              }}
              placeholder="A, B, C"
            />
          </label>
          <label>
            <span>Capacité véhicule</span>
            <input
              type="number"
              min="1"
              step="1"
              value={typeof scenario.vehicleCapacity === 'number' ? scenario.vehicleCapacity : ''}
              onChange={(e) => updateField('vehicleCapacity', parseOptionalNumber(e.target.value))}
            />
          </label>
        </div>
      </fieldset>

      <fieldset disabled={disabled} className="form-section">
        <legend>Paramètres de coût et recherche</legend>
        <div className="form-grid">
          <label>
            <span>Coût / km</span>
            <input
              type="number"
              min="0"
              step="any"
              value={typeof costParameters.distanceCostPerKm === 'number' ? costParameters.distanceCostPerKm : ''}
              onChange={(e) => updateCostParam('distanceCostPerKm', parseOptionalNumber(e.target.value))}
            />
          </label>
          <label>
            <span>Pénalité déficit / unité</span>
            <input
              type="number"
              min="0"
              step="any"
              value={typeof costParameters.shortagePenaltyPerUnit === 'number' ? costParameters.shortagePenaltyPerUnit : ''}
              onChange={(e) => updateCostParam('shortagePenaltyPerUnit', parseOptionalNumber(e.target.value))}
            />
          </label>
          <label>
            <span>Pénalité péremption / unité</span>
            <input
              type="number"
              min="0"
              step="any"
              value={typeof costParameters.expirationPenaltyPerUnit === 'number' ? costParameters.expirationPenaltyPerUnit : ''}
              onChange={(e) => updateCostParam('expirationPenaltyPerUnit', parseOptionalNumber(e.target.value))}
            />
          </label>
          <label>
            <span>Itérations max</span>
            <input
              type="number"
              min="1"
              step="1"
              value={typeof searchParameters.maxIterations === 'number' ? searchParameters.maxIterations : ''}
              onChange={(e) => updateSearchParam('maxIterations', parseOptionalNumber(e.target.value))}
            />
          </label>
        </div>
      </fieldset>

      <fieldset disabled={disabled} className="form-section">
        <legend>Lots disponibles ({lots.length})</legend>
        {lots.length === 0 ? (
          <p className="muted small-note">Aucun lot défini.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Hôpital</th>
                  <th scope="col">Groupe du lot</th>
                  <th scope="col" className="num">Quantité</th>
                  <th scope="col" className="num">Péremption (j)</th>
                  <th scope="col"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot, idx) => (
                  <tr key={idx}>
                    <td>
                      <input
                        type="text"
                        aria-label={`ID lot ${idx + 1}`}
                        value={typeof lot.id === 'string' ? lot.id : ''}
                        onChange={(e) => updateLot(idx, { id: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        aria-label={`Hôpital lot ${idx + 1}`}
                        value={typeof lot.hospital === 'string' ? lot.hospital : ''}
                        onChange={(e) => updateLot(idx, { hospital: e.target.value })}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`Groupe sanguin du lot donneur ${idx + 1}`}
                        value={typeof lot.category === 'string' ? lot.category : 'O-'}
                        onChange={(e) => updateLot(idx, { category: e.target.value })}
                      >
                        {typeof lot.category === 'string' && !compatibleLotGroups.includes(lot.category as typeof BLOOD_GROUPS[number]) && <option value={lot.category}>{lot.category} (aucune demande compatible)</option>}
                        {compatibleLotGroups.map((group) => <option key={group} value={group}>{group}</option>)}
                      </select>
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`Quantité lot ${idx + 1}`}
                        step="1"
                        value={typeof lot.quantity === 'number' ? lot.quantity : ''}
                        onChange={(e) => updateLot(idx, { quantity: parseOptionalNumber(e.target.value) })}
                      />
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`Péremption lot ${idx + 1}`}
                        step="1"
                        value={typeof lot.expiresInDays === 'number' ? lot.expiresInDays : ''}
                        onChange={(e) => updateLot(idx, { expiresInDays: parseOptionalNumber(e.target.value) })}
                      />
                    </td>
                    <td>
                      <button type="button" className="btn-small" onClick={() => removeLot(idx)}>
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button type="button" className="btn-small" onClick={addLot}>
          + Ajouter un lot
        </button>
      </fieldset>

      <fieldset disabled={disabled} className="form-section">
        <legend>Demandes exprimées ({demands.length})</legend>
        {demands.length === 0 ? (
          <p className="muted small-note">Aucune demande définie.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead>
                <tr>
                  <th scope="col">Hôpital</th>
                  <th scope="col">Groupe demandé</th>
                  <th scope="col" className="num">Quantité demandée</th>
                  <th scope="col"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {demands.map((demand, idx) => (
                  <tr key={idx}>
                    <td>
                      <input
                        type="text"
                        aria-label={`Hôpital demande ${idx + 1}`}
                        value={typeof demand.hospital === 'string' ? demand.hospital : ''}
                        onChange={(e) => updateDemand(idx, { hospital: e.target.value })}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`Groupe sanguin demandé ${idx + 1}`}
                        value={typeof demand.category === 'string' ? demand.category : 'O-'}
                        onChange={(e) => updateDemand(idx, { category: e.target.value })}
                      >
                        {typeof demand.category === 'string' && ![...BLOOD_GROUPS, 'X', 'Y'].includes(demand.category as typeof BLOOD_GROUPS[number] | 'X' | 'Y') && <option value={demand.category}>{demand.category}</option>}
                        {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                      </select>
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`Quantité demande ${idx + 1}`}
                        step="1"
                        value={typeof demand.quantity === 'number' ? demand.quantity : ''}
                        onChange={(e) => updateDemand(idx, { quantity: parseOptionalNumber(e.target.value) })}
                      />
                    </td>
                    <td>
                      <button type="button" className="btn-small" onClick={() => removeDemand(idx)}>
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button type="button" className="btn-small" onClick={addDemand}>
          + Ajouter une demande
        </button>
      </fieldset>
    </div>
  );
}
