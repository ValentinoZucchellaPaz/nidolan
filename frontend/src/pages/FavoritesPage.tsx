/** Atajo a los elementos marcados de Mi Drive. */
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Entry } from "../api/types";
import { EntryList } from "../components/EntryList";

export function FavoritesPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<Entry[]>("/favorites")
      .then(setEntries)
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : "No se pudieron cargar los favoritos.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Acceso rápido</p>
          <h1>Favoritos</h1>
          <p>Archivos y carpetas que marcaste para encontrarlos rápido.</p>
        </div>
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Cargando favoritos…</p>
      ) : entries.length ? (
        <EntryList entries={entries} />
      ) : (
        !error && (
          <p className="empty">
            Todavía no tenés favoritos. Usá el menú ··· de un elemento para
            marcarlo.
          </p>
        )
      )}
    </>
  );
}
