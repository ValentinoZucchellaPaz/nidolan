/** Restaura o elimina definitivamente elementos de Mi Drive. */
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import type { Entry } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { formatSize } from "../components/EntryList";
import { Icon } from "../components/Icon";

export function TrashPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Entry | "all" | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setEntries(await api<Entry[]>("/trash"));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo abrir la papelera.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function change(path: string, method: string) {
    await api(path, method);
    await refresh();
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Elementos recuperables</p>
          <h1>Papelera</h1>
          <p>
            Los elementos se conservan hasta que los restaures o los elimines
            definitivamente.
          </p>
        </div>
        {entries.length > 0 && (
          <button className="button danger" onClick={() => setConfirm("all")}>
            Vaciar papelera
          </button>
        )}
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Cargando papelera…</p>
      ) : entries.length ? (
        <div className="trash-list">
          {entries.map((entry) => (
            <article className="trash-row" key={entry.id}>
              <span className="entry-icon">
                <Icon kind={entry.kind} />
              </span>
              <span className="trash-name">{entry.name}</span>
              <span className="entry-size">
                {entry.kind === "folder"
                  ? "Carpeta"
                  : formatSize(entry.size_bytes)}
              </span>
              <div className="trash-actions">
                <button
                  className="button primary"
                  onClick={() =>
                    void change(`/trash/${entry.id}/restore`, "POST").catch(
                      (cause) =>
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : "No se pudo restaurar.",
                        ),
                    )
                  }
                >
                  Restaurar
                </button>
                <button
                  className="button danger"
                  onClick={() => setConfirm(entry)}
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !error && <p className="empty">La papelera está vacía.</p>
      )}
      {confirm && (
        <ConfirmDialog
          title={
            confirm === "all" ? "Vaciar papelera" : "Eliminar definitivamente"
          }
          message={
            confirm === "all"
              ? "¿Eliminar definitivamente todo el contenido de la papelera?"
              : `¿Eliminar definitivamente «${confirm.name}»?`
          }
          confirmLabel="Eliminar definitivamente"
          onClose={() => setConfirm(null)}
          onConfirm={() =>
            change(
              confirm === "all" ? "/trash" : `/trash/${confirm.id}`,
              "DELETE",
            )
          }
        />
      )}
    </>
  );
}
