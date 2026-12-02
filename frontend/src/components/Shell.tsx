/** Navegación común de escritorio y celular. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { api } from "../api/client";
import type { Source } from "../api/types";

export function Shell({
  username,
  onLogout,
  logoutError,
  children,
}: {
  username: string;
  onLogout: () => Promise<void>;
  logoutError: string;
  children: ReactNode;
}) {
  const [sources, setSources] = useState<Source[]>([]);
  const [sourcesError, setSourcesError] = useState(false);
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 1020px)').matches);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('nidolan-sidebar-collapsed') === '1'; }
    catch { return false; }
  });
  const brand = useRef<HTMLAnchorElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const location = useLocation();
  useEffect(() => {
    api<Source[]>("/sources")
      .then(setSources)
      .catch(() => setSourcesError(true));
  }, []);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    try { localStorage.setItem('nidolan-sidebar-collapsed', collapsed ? '1' : '0'); }
    catch { /* Preferencia opcional si el navegador bloquea almacenamiento. */ }
  }, [collapsed]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1020px)');
    const update = () => { setMobile(media.matches); if (!media.matches) setOpen(false); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  useEffect(() => {
    if (open) brand.current?.focus();
    else if (wasOpen.current) menuButton.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return (
    <div className={`app-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside
        className={`sidebar ${open ? "open" : ""}`}
        id="sidebar"
        aria-label="Navegación principal"
      >
        <Link ref={brand} className="brand" to="/">
          <img
            className="brand-mark"
            src="/nidolan-icon.png"
            alt=""
            aria-hidden="true"
          />
          <span>NidoLAN</span>
        </Link>
        <button className="icon-button sidebar-close" type="button" aria-label="Cerrar navegación" onClick={() => setOpen(false)}>×</button>
        <nav>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            end
            to="/"
          >
            <span>⌂</span> Inicio
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/drive"
          >
            <span>▣</span> Mi Drive
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/search"
          >
            <span>⌕</span> Buscar
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/favorites"
          >
            <span>★</span> Favoritos
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/trash"
          >
            <span>▤</span> Papelera
          </NavLink>
          <p className="nav-caption">Ubicaciones vinculadas</p>
          {sources.map((source) => (
            <NavLink
              key={source.id}
              className={({ isActive }) =>
                `nav-link ${isActive ? "selected" : ""}`
              }
              to={`/sources/${source.id}/`}
            >
              <span
                className={`source-dot ${source.available ? "" : "offline"}`}
              />
              {source.name}
              {!source.available && (
                <span className="sr-only">(no disponible)</span>
              )}
            </NavLink>
          ))}
          {sourcesError && <p className="nav-caption" role="alert">No se pudieron cargar las ubicaciones.</p>}
        </nav>
        <div className="sidebar-bottom">
          <span className="status-dot" />
          Servidor local
          <br />
          <small>Archivos en tu propia PC</small>
        </div>
      </aside>
      <div className="workspace" inert={open}>
        <header className="topbar">
          <button
            ref={menuButton}
            className="icon-button menu-toggle"
            type="button"
            aria-label={mobile ? 'Abrir navegación' : collapsed ? 'Mostrar navegación' : 'Ocultar navegación'}
            aria-controls="sidebar"
            aria-expanded={mobile ? open : !collapsed}
            onClick={() => { if (mobile) setOpen(true); else setCollapsed(value => !value); }}
          >
            ☰
          </button>
          <Link className="mobile-brand" to="/">
            NidoLAN
          </Link>
          <div className="topbar-spacer" />
          <span className="user-label">{username}</span>
          <button className="button subtle" type="button" onClick={onLogout}>
            Salir
          </button>
        </header>
        <main className="content" id="main-content">
          {logoutError && <p className="notice error" role="alert">{logoutError}</p>}
          {children}
        </main>
      </div>
      {!open ? null : <div className="scrim" onClick={() => setOpen(false)} />}
    </div>
  );
}
