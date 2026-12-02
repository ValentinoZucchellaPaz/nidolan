/** Navegación común de escritorio y celular. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { api } from "../api/client";
import type { Source } from "../api/types";
import { NavIcon } from "./NavIcon";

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
    const media = window.matchMedia("(max-width: 1020px)");
    const update = () => {
      if (!media.matches) setOpen(false);
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  useEffect(() => {
    if (open) brand.current?.focus();
    else if (wasOpen.current) menuButton.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return (
    <div className="app-shell">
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
        <button
          className="icon-button sidebar-close"
          type="button"
          aria-label="Cerrar navegación"
          onClick={() => setOpen(false)}
        >
          <NavIcon name="close" />
        </button>
        <nav>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            end
            to="/"
          >
            <NavIcon name="home" /><span className="nav-text">Inicio</span>
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/drive"
          >
            <NavIcon name="drive" /><span className="nav-text">Mi Drive</span>
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/search"
          >
            <NavIcon name="search" /><span className="nav-text">Buscar</span>
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/favorites"
          >
            <NavIcon name="favorites" /><span className="nav-text">Favoritos</span>
          </NavLink>
          <NavLink
            className={({ isActive }) =>
              `nav-link ${isActive ? "selected" : ""}`
            }
            to="/trash"
          >
            <NavIcon name="trash" /><span className="nav-text">Papelera</span>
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
              <NavIcon name="source" />
              <span className="nav-text" title={source.name}>{source.name}</span>
              <span className={`source-dot ${source.available ? "" : "offline"}`} aria-hidden="true" />
              {!source.available && (
                <span className="sr-only">(no disponible)</span>
              )}
            </NavLink>
          ))}
          {sourcesError && (
            <p className="nav-caption" role="alert">
              No se pudieron cargar las ubicaciones.
            </p>
          )}
        </nav>
        <div className="sidebar-account">
          <div className="account-line">
            <NavIcon name="user" />
            <span className="account-name" title={username}>{username}</span>
            <button className="logout-button" type="button" onClick={onLogout}>Salir</button>
          </div>
          {logoutError && <p className="sidebar-logout-error" role="alert">{logoutError}</p>}
        </div>
      </aside>
      <div className="workspace" inert={open}>
        <header className="topbar">
          <button
            ref={menuButton}
            className="icon-button menu-toggle"
            type="button"
            aria-label="Abrir navegación"
            aria-controls="sidebar"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <NavIcon name="menu" />
          </button>
          <Link className="mobile-brand" to="/">
            NidoLAN
          </Link>
        </header>
        <main className="content" id="main-content">
          {children}
        </main>
      </div>
      {!open ? null : <div className="scrim" onClick={() => setOpen(false)} />}
    </div>
  );
}
