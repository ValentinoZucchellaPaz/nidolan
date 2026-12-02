/** Búsqueda global por nombre en los dos espacios. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { Entry, SearchResults } from "../api/types";
import { EntryList } from "../components/EntryList";

const PAGE_SIZE = 15;

function searchUrl(query: string, offset: number) {
  return `/search?q=${encodeURIComponent(query)}&offset=${offset}&limit=${PAGE_SIZE}`;
}

function SearchSkeleton() {
  return (
    <div className="search-skeleton" role="status">
      <span className="sr-only">Cargando resultados…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div className="search-skeleton-row" aria-hidden="true" key={index}>
          <span className="search-skeleton-icon" />
          <span className="search-skeleton-name" />
          <span className="search-skeleton-detail" />
        </div>
      ))}
    </div>
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") ?? "").trim().slice(0, 100);
  const [input, setInput] = useState(query);
  const [result, setResult] = useState<SearchResults | null>(null);
  const [error, setError] = useState("");
  const [moreError, setMoreError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchRun, setSearchRun] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const current = ++requestId.current;
    setInput(query);
    setResult(null);
    setError("");
    setMoreError("");
    setLoadingMore(false);
    if (query.length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api<SearchResults>(searchUrl(query, 0))
      .then((data) => {
        if (current === requestId.current) setResult(data);
      })
      .catch((cause) => {
        if (current === requestId.current)
          setError(cause instanceof ApiError ? cause.message : "No se pudo buscar. Revisá la conexión e intentá de nuevo.");
      })
      .finally(() => {
        if (current === requestId.current) setLoading(false);
      });
    return () => {
      requestId.current++;
    };
  }, [query, searchRun]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = input.trim();
    setInput(next);
    setParams(next ? { q: next } : {});
    setSearchRun((run) => run + 1);
  }

  async function loadMore() {
    if (!result || result.next_offset === null || loadingMore) return;
    const current = requestId.current;
    setMoreError("");
    setLoadingMore(true);
    try {
      const data = await api<SearchResults>(searchUrl(query, result.next_offset));
      if (current === requestId.current)
        setResult((previous) => previous?.query === data.query
          ? { ...data, entries: [...previous.entries, ...data.entries] }
          : previous);
    } catch (cause) {
      if (current === requestId.current)
        setMoreError(cause instanceof ApiError ? cause.message : "No se pudieron cargar más resultados. Revisá la conexión e intentá de nuevo.");
    } finally {
      if (current === requestId.current) setLoadingMore(false);
    }
  }

  const groups: { key: string; name: string; url: string; entries: Entry[] }[] = [];
  for (const entry of result?.entries ?? []) {
    const key = entry.source_id ? `source:${entry.source_id}` : "drive";
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = {
        key,
        name: entry.location,
        url: entry.source_id ? `/sources/${encodeURIComponent(entry.source_id)}/` : "/drive",
        entries: [],
      };
      groups.push(group);
    }
    group.entries.push(entry);
  }

  return (
    <>
      <div className="page-heading">
        <div>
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
        <button className="button primary" type="submit">Buscar</button>
      </form>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!query ? (
        <div className="empty search-intro">
          <strong>Encontrá tus archivos y carpetas</strong>
          Escribí un nombre y pulsá Buscar para revisar Mi Drive y tus ubicaciones vinculadas.
        </div>
      ) : query.length < 2 ? (
        <p className="empty">Escribí al menos 2 caracteres para buscar.</p>
      ) : loading ? (
        <SearchSkeleton />
      ) : error || result?.query !== query ? null : result.total === 0 ? (
        <p className="empty">No se encontraron resultados para «{query}».</p>
      ) : (
        <>
          <p className="search-summary">{result.entries.length} de {result.total} resultados para «{result.query}»</p>
          <div className="search-results">
            {groups.map((group) => (
              <section className="search-group" key={group.key}>
                <h2><Link to={group.url}>{group.name}</Link></h2>
                <EntryList entries={group.entries} />
              </section>
            ))}
          </div>
          {loadingMore && <SearchSkeleton />}
          {moreError && <p className="notice error" role="alert">{moreError}</p>}
          {result.next_offset !== null && (
            <button className="button subtle search-more" type="button" onClick={loadMore} disabled={loadingMore}>
              {moreError ? "Reintentar" : "Cargar más"}
            </button>
          )}
        </>
      )}
    </>
  );
}
