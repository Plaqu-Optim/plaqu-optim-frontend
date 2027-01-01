import type { NavPage } from './Sidebar';

interface HeaderProps {
  page: NavPage;
}

const PAGE_META: Record<NavPage, { title: string; description: string }> = {
  scenario: {
    title: 'Configuration du scénario',
    description: 'Paramétrez les hôpitaux, lots, demandes et lancez l’optimisation.',
  },
  results: {
    title: 'Résultats d’optimisation',
    description: 'Indicateurs de coût, tournée calculée et besoins résiduels.',
  },
  compare: {
    title: 'Comparaison des modes de visite',
    description: 'Analyse comparative entre tournées combinées et séparées.',
  },
  history: {
    title: 'Historique privé',
    description: 'Consultez et rejouez vos exécutions enregistrées.',
  },
};

export function Header({ page }: HeaderProps) {
  const meta = PAGE_META[page];
  return (
    <header className="topbar">
      <div>
        <h1>{meta.title}</h1>
        <p className="topbar-desc">{meta.description}</p>
      </div>
      <div className="topbar-status" title="API FastAPI">
        <span className="topbar-status-dot" aria-hidden="true" />
        <span>API Plaqu’Optim</span>
      </div>
    </header>
  );
}
