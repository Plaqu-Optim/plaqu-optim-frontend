export type NavPage = 'scenario' | 'results' | 'compare' | 'history';

interface SidebarProps {
  page: NavPage;
  hasResult: boolean;
  userEmail?: string;
  onNavigate: (page: NavPage) => void;
  onLogout?: () => void;
}

export function Sidebar({ page, hasResult, userEmail, onNavigate, onLogout }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Navigation principale">
      <div>
        <div className="sidebar-brand">
          <div className="sidebar-logo" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v20M2 12h20" />
            </svg>
          </div>
          <div>
            <div className="sidebar-title">Plaqu’Optim</div>
            <div className="sidebar-subtitle">Logistique plaquettaire</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className="nav-item"
            aria-pressed={page === 'scenario'}
            onClick={() => onNavigate('scenario')}
          >
            <span className="nav-item-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              Scénario
            </span>
          </button>

          <button
            type="button"
            className="nav-item"
            aria-pressed={page === 'results'}
            onClick={() => onNavigate('results')}
          >
            <span className="nav-item-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 3v18h18" />
                <path d="m19 9-5 5-4-4-3 3" />
              </svg>
              Résultats
            </span>
            {hasResult && <span className="nav-dot" title="Résultat disponible" />}
          </button>

          <button
            type="button"
            className="nav-item"
            aria-pressed={page === 'compare'}
            onClick={() => onNavigate('compare')}
          >
            <span className="nav-item-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 3h5v5" />
                <path d="M8 3H3v5" />
                <path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" />
                <path d="m15 9 6-6" />
              </svg>
              Comparer
            </span>
          </button>

          <button
            type="button"
            className="nav-item"
            aria-pressed={page === 'history'}
            onClick={() => onNavigate('history')}
          >
            <span className="nav-item-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              Historique
            </span>
          </button>
        </nav>
      </div>

      <div className="sidebar-bottom">
        {userEmail && (
          <div className="sidebar-user">
            <span className="sidebar-user-email" title={userEmail}>{userEmail}</span>
            {onLogout && (
              <button type="button" className="sidebar-logout" onClick={onLogout}>
                Déconnexion
              </button>
            )}
          </div>
        )}
        <div className="sidebar-footer">
          <span>Plaqu’Optim</span>
          <span>v0.1.0</span>
        </div>
      </div>
    </aside>
  );
}
