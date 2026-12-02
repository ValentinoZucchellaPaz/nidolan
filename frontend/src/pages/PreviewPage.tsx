/** Página de archivo con imagen/PDF en línea y descarga explícita. */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, canPreview, fileUrl } from "../api/client";
import type { EntryWithParents } from "../api/types";
import { formatSize } from "../components/EntryList";

export function PreviewPage() {
  const params = useParams();
  const fileId = params.fileId;
  const sourceId = params.sourceId;
  const path = params["*"] ?? "";
  const [entry, setEntry] = useState<EntryWithParents | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setEntry(null);
    setError("");
    setLoading(true);
    const url = fileId
      ? `/files/${encodeURIComponent(fileId)}`
      : `/sources/${encodeURIComponent(sourceId ?? "")}/file?path=${encodeURIComponent(path)}`;
    api<EntryWithParents>(url)
      .then((data) => {
        if (active) setEntry(data);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "No se pudo abrir el archivo.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fileId, sourceId, path]);
  const parent = path.split("/").slice(0, -1).map(encodeURIComponent).join("/");
  const back = fileId
    ? entry?.parent_id
      ? `/drive/${encodeURIComponent(entry.parent_id)}`
      : "/drive"
    : `/sources/${encodeURIComponent(sourceId ?? "")}/${parent}`;
  const fullPath = entry && [entry.location, ...entry.parents.map((folder) => folder.name), entry.name].join(" / ");
  return (
    <>
      <div className="browser-location-bar preview-location-bar">
        <nav className="breadcrumbs preview-breadcrumbs" aria-label="Ruta">
          <Link className="back-link" to={back}>
            ← Volver
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" title={entry?.name}>
            {entry?.name ?? "Archivo"}
          </span>
        </nav>
      </div>
      {loading && <p role="status">Abriendo archivo…</p>}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {entry && (
        <>
          <div className="preview-header">
            <h1>{entry.name}</h1>
            <p>Archivo · {entry.location}</p>
            <div className="preview-actions">
              {canPreview(entry) && (
                <a
                  className="button subtle"
                  href={fileUrl(entry, "content")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir en otra pestaña
                </a>
              )}
              <a className="button primary" href={fileUrl(entry, "download")}>
                ↓ Descargar
              </a>
            </div>
          </div>
          <section
            className="preview-panel"
            aria-label={`Archivo ${entry.name}`}
          >
            {canPreview(entry) ? (
              /\.pdf$/i.test(entry.name) ? (
                <iframe
                  className="preview-pdf"
                  src={fileUrl(entry, "content")}
                  title={`Vista previa de ${entry.name}`}
                />
              ) : (
                <img
                  className="preview-image"
                  src={fileUrl(entry, "content")}
                  alt={entry.name}
                />
              )
            ) : (
              <div className="preview-unavailable">
                <strong>Vista previa no disponible</strong>
                <p>
                  Podés descargar este archivo para abrirlo en tu dispositivo.
                </p>
              </div>
            )}
          </section>
          <dl className="file-details">
            <div>
              <dt>Tipo</dt>
              <dd>
                {entry.name.includes(".")
                  ? entry.name.split(".").at(-1)?.toUpperCase()
                  : "Archivo"}
              </dd>
            </div>
            <div>
              <dt>Tamaño</dt>
              <dd>{formatSize(entry.size_bytes)}</dd>
            </div>
            <div>
              <dt>Modificado</dt>
              <dd>{new Date(entry.updated_at).toLocaleString("es-AR")}</dd>
            </div>
            <div className="file-path-detail">
              <dt>Ruta completa</dt>
              <dd>{fullPath}</dd>
            </div>
          </dl>
        </>
      )}
    </>
  );
}
