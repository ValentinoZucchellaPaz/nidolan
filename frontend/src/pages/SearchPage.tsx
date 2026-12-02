/** Búsqueda global por nombre en los dos espacios. */
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type { SearchResults } from "../api/types";
import { EntryList } from "../components/EntryList";

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const [input, setInput] = useState(query);
  const [result, setResult] = useState<SearchResults | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setInput(query);
    setError("");
    if (query.trim().length < 2) {
      setResult(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api<SearchResults>(`/search?q=${encodeURIComponent(query)}`)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "No se pudo buscar.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);
  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setParams({ q: input });
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Mi Drive y ubicaciones vinculadas</p>
          <h1>Buscar</h1>
          <p>Buscá por nombre de archivo o carpeta.</p>
        </div>
      </div>
      <form className="global-search-form" onSubmit={submit}>
        <label>
          Nombre
          <input
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            minLength={2}
            maxLength={100}
            placeholder="Por ejemplo: apuntes.pdf"
          />
        </label>
        <button className="button primary" type="submit">
          Buscar
        </button>
      </form>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {query.length < 2 ? (
        <p className="empty">Escribí al menos 2 caracteres para buscar.</p>
      ) : loading ? (
        <p role="status">Buscando…</p>
      ) : error ? null : result?.query !== query ? null : result.entries
          .length ? (
        <>
          <p className="search-summary">
            {result.entries.length} resultado
            {result.entries.length === 1 ? "" : "s"} para «{result.query}»
            {result.truncated ? " · se muestran resultados parciales" : ""}
          </p>
          <div className="search-results">
            {result.entries.map((entry) => (
              <section
                className="search-result"
                key={entry.id ?? `${entry.source_id}:${entry.path}`}
              >
                <p className="search-location">{entry.location}</p>
                <EntryList entries={[entry]} />
              </section>
            ))}
          </div>
        </>
      ) : (
        !error && (
          <p className="empty">No se encontraron resultados para «{query}».</p>
        )
      )}
    </>
  );
}
