/** Centraliza solicitudes, errores de sesión y token CSRF. */
import type { Entry, Session, UploadResult } from "./types";

let csrfToken = "";

export class ApiError extends Error {
  constructor(
    public status: number,
    detail: string,
  ) {
    super(detail);
  }
}

export function setSession(session: Session | null) {
  csrfToken = session?.csrf_token ?? "";
}

export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(csrfToken && method !== "GET" ? { "X-CSRF-Token": csrfToken } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 401 && path !== "/session")
    window.dispatchEvent(new Event("nidolan-unauthorized"));
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      detail?: string;
    };
    throw new ApiError(
      response.status,
      data.detail ?? `Error ${response.status}`,
    );
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}

export function uploadFiles(
  files: FileList | File[],
  parentId: string | null,
  onProgress: (value: number) => void,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("parent_id", parentId ?? "");
    Array.from(files).forEach((file) => form.append("upload", file, file.name));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files");
    xhr.setRequestHeader("X-CSRF-Token", csrfToken);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () =>
      reject(new ApiError(0, "Se perdió la conexión. Volvé a intentar."));
    xhr.onload = () => {
      if (xhr.status === 401)
        window.dispatchEvent(new Event("nidolan-unauthorized"));
      if (xhr.status >= 200 && xhr.status < 300)
        resolve(JSON.parse(xhr.responseText) as UploadResult);
      else {
        let detail = `Error ${xhr.status}`;
        try {
          detail =
            (JSON.parse(xhr.responseText) as { detail?: string }).detail ??
            detail;
        } catch {
          /* Respuesta sin JSON. */
        }
        reject(new ApiError(xhr.status, detail));
      }
    };
    xhr.send(form);
  });
}

export function fileUrl(entry: Entry, mode: "download" | "content"): string {
  if (entry.id) return `/api/files/${encodeURIComponent(entry.id)}/${mode}`;
  return `/api/sources/${encodeURIComponent(entry.source_id ?? "")}/${mode}?path=${encodeURIComponent(entry.path ?? "")}`;
}

export function entryUrl(entry: Entry): string {
  if (entry.kind === "folder") {
    return entry.id
      ? `/drive/${encodeURIComponent(entry.id)}`
      : `/sources/${encodeURIComponent(entry.source_id ?? "")}/${(entry.path ?? "").split("/").map(encodeURIComponent).join("/")}`;
  }
  return previewUrl(entry);
}

export function previewUrl(entry: Entry): string {
  return entry.id
    ? `/preview/files/${encodeURIComponent(entry.id)}`
    : `/preview/sources/${encodeURIComponent(entry.source_id ?? "")}/${(entry.path ?? "").split("/").map(encodeURIComponent).join("/")}`;
}

export function canPreview(entry: Entry): boolean {
  return (
    entry.kind === "file" && /\.(gif|jpe?g|png|webp|pdf)$/i.test(entry.name)
  );
}
