/** Inicio con ubicaciones y archivos recientes. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Entry, Source } from "../api/types";
import { EntryList } from "../components/EntryList";
import { NavIcon } from "../components/NavIcon";

export function HomePage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [recent, setRecent] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api<Source[]>("/sources"), api<Entry[]>("/recent")])
      .then(([locations, files]) => {
        setSources(locations);
        setRecent(files);
      })
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : "No se pudo cargar el inicio.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);
  return (
    <>
      <div className="page-heading simple-heading">
        <div>
          <h1>Inicio</h1>
          <p>Elegí una ubicación o retomá un archivo reciente.</p>
        </div>
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <section className="home-section">
        <h2>Ubicaciones</h2>
        <div className="location-grid">
          <Link className="location-card" to="/drive">
            <span className="location-card-heading"><NavIcon name="drive" /><strong>Mi Drive</strong></span>
            <small>Tus archivos y carpetas</small>
          </Link>
          {sources.map((source) => (
            <Link
              className="location-card"
              to={`/sources/${source.id}/`}
              key={source.id}
            >
              <span className="location-card-heading"><NavIcon name="source" /><strong>{source.name}</strong></span>
              <small>
                {source.available
                  ? "Carpeta vinculada · solo lectura"
                  : "No disponible · revisá el montaje"}
              </small>
            </Link>
          ))}
        </div>
      </section>
      <section className="home-section">
        <h2>Recientes</h2>
        {loading ? (
          <p role="status">Cargando recientes…</p>
        ) : recent.length ? (
          <EntryList entries={recent} />
        ) : (
          !error && (
            <p className="empty">
              Todavía no subiste archivos. Abrí Mi Drive para empezar.
            </p>
          )
        )}
      </section>
    </>
  );
}
