/** Dibuja archivos de ambos espacios con sus enlaces autenticados. */
import { useRef, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { canPreview, entryUrl, fileUrl } from "../api/client";
import type { Entry } from "../api/types";
import { EntryMenu, type EntryAction } from "../features/EntryMenu";
import { Icon, iconKind } from "./Icon";

export function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = size / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value.toFixed(1)} ${units[index]}`;
}

export type FileMoveDrag = {
  activeId: string | null;
  targetId: string | null;
  start: (entry: Entry, event: DragEvent<HTMLElement>) => void;
  end: () => void;
  over: (id: string, event: DragEvent<HTMLElement>) => void;
  leave: (event: DragEvent<HTMLElement>) => void;
  drop: (id: string, event: DragEvent<HTMLElement>) => void;
};

export function EntryList({
  entries,
  view = "list",
  onAction,
  moveDrag,
}: {
  entries: Entry[];
  view?: "list" | "grid";
  onAction?: (entry: Entry, action: EntryAction) => void;
  moveDrag?: FileMoveDrag;
}) {
  if (view === "grid")
    return (
      <div className="file-grid" id="file-list">
        {entries.map((entry) => <GridCard key={entry.id ?? `${entry.source_id}:${entry.path}`} entry={entry} onAction={onAction} moveDrag={moveDrag} />)}
      </div>
    );
  return (
    <div className="file-list" id="file-list">
      {entries.map((entry) => {
        const kind = iconKind(entry.name, entry.kind === "folder");
        const url = entryUrl(entry);
        return (
          <article
            className={`file-row ${moveDrag?.targetId === entry.id && entry.kind === "folder" ? "move-target" : ""} ${moveDrag?.activeId === entry.id ? "moving-file" : ""}`}
            key={entry.id ?? `${entry.source_id}:${entry.path}`}
            draggable={Boolean(moveDrag && entry.kind === "file" && entry.id)}
            onDragStart={moveDrag && entry.kind === "file" ? (event) => moveDrag.start(entry, event) : undefined}
            onDragEnd={moveDrag?.end}
            onDragOver={moveDrag && entry.kind === "folder" && entry.id ? (event) => moveDrag.over(entry.id!, event) : undefined}
            onDragLeave={moveDrag && entry.kind === "folder" ? moveDrag.leave : undefined}
            onDrop={moveDrag && entry.kind === "folder" && entry.id ? (event) => moveDrag.drop(entry.id!, event) : undefined}
            onContextMenu={onAction ? (event) => {
              event.preventDefault();
              const button = event.currentTarget.querySelector<HTMLButtonElement>(".row-menu");
              if (button?.getAttribute("aria-expanded") !== "true") button?.click();
            } : undefined}
          >
            <Link
              className="row-link"
              to={url}
              aria-label={`${entry.kind === "folder" ? "Abrir carpeta" : "Abrir archivo"} ${entry.name}`}
            >
              {rowContent(entry, kind)}
            </Link>
            {onAction && <EntryMenu entry={entry} onAction={onAction} />}
          </article>
        );
      })}
    </div>
  );
}

function GridCard({ entry, onAction, moveDrag }: { entry: Entry; onAction?: (entry: Entry, action: EntryAction) => void; moveDrag?: FileMoveDrag }) {
  const menuButton = useRef<HTMLButtonElement>(null);
  const kind = iconKind(entry.name, entry.kind === "folder");
  return <article
    className={`grid-card ${moveDrag?.targetId === entry.id && entry.kind === "folder" ? "move-target" : ""} ${moveDrag?.activeId === entry.id ? "moving-file" : ""}`}
    draggable={Boolean(moveDrag && entry.kind === "file" && entry.id)}
    onDragStart={moveDrag && entry.kind === "file" ? (event) => moveDrag.start(entry, event) : undefined}
    onDragEnd={moveDrag?.end}
    onDragOver={moveDrag && entry.kind === "folder" && entry.id ? (event) => moveDrag.over(entry.id!, event) : undefined}
    onDragLeave={moveDrag && entry.kind === "folder" ? moveDrag.leave : undefined}
    onDrop={moveDrag && entry.kind === "folder" && entry.id ? (event) => moveDrag.drop(entry.id!, event) : undefined}
    onContextMenu={onAction ? (event) => {
      event.preventDefault();
      if (menuButton.current?.getAttribute("aria-expanded") !== "true") menuButton.current?.click();
    } : undefined}
  >
    <Link className="grid-card-link" to={entryUrl(entry)}>{gridContent(entry, kind)}</Link>
    {onAction && <EntryMenu entry={entry} onAction={onAction} grid buttonRef={menuButton} />}
  </article>;
}

function rowContent(entry: Entry, kind: string) {
  return (
    <>
      <span className="entry-icon">
        <Icon kind={kind} />
      </span>
      <span className="entry-main">
        <span className="entry-name" title={entry.name}>
          {entry.name}
          {entry.favorite && (
            <span className="favorite-mark" aria-label="Favorito">
              {" "}
              ★
            </span>
          )}
        </span>
        {entry.tags.length > 0 && (
          <span className="tag-list">
            {entry.tags.map((tag) => (
              <span className="tag-chip" key={tag}>
                {tag}
              </span>
            ))}
          </span>
        )}
        <span className="entry-mobile-meta">
          {entry.kind === "folder" ? "Carpeta" : formatSize(entry.size_bytes)} ·{" "}
          {new Date(entry.updated_at).toLocaleDateString("es-AR")}
        </span>
      </span>
      <span className="entry-size">
        {entry.kind === "folder" ? "—" : formatSize(entry.size_bytes)}
      </span>
      <time className="entry-date">
        {new Date(entry.updated_at).toLocaleDateString("es-AR")}
      </time>
      <span className="row-chevron" aria-hidden="true">
        ›
      </span>
    </>
  );
}

function gridContent(entry: Entry, kind: string) {
  return (
    <>
      {kind === "image" && canPreview(entry) ? (
        <img
          className="grid-thumb"
          src={fileUrl(entry, "content")}
          alt=""
          loading="lazy"
        />
      ) : (
        <span className="grid-icon">
          <Icon kind={kind} />
        </span>
      )}
      <span className="grid-name" title={entry.name}>
        {entry.name}
        {entry.favorite && (
          <span className="favorite-mark" aria-label="Favorito">
            {" "}
            ★
          </span>
        )}
      </span>
      {entry.tags.length > 0 && (
        <span className="tag-list">
          {entry.tags.map((tag) => (
            <span className="tag-chip" key={tag}>
              {tag}
            </span>
          ))}
        </span>
      )}
      <span className="grid-meta">
        {entry.kind === "folder" ? "Carpeta" : formatSize(entry.size_bytes)} ·{" "}
        {new Date(entry.updated_at).toLocaleDateString("es-AR")}
      </span>
    </>
  );
}
