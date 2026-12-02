/** Datos que entrega FastAPI; la interfaz decide cómo mostrarlos. */
export type Entry = {
  id: string | null;
  parent_id: string | null;
  source_id: string | null;
  path: string | null;
  name: string;
  kind: "file" | "folder";
  size_bytes: number;
  updated_at: string;
  favorite: boolean;
  tags: string[];
  location: string;
  parents?: { name: string; id: string | null; path: string | null }[];
};
export type EntryWithParents = Entry & { parents: NonNullable<Entry["parents"]> };

export type Source = { id: string; name: string; available: boolean };
export type DriveListing = {
  folder: { id: string | null; name: string };
  breadcrumbs: { id: string | null; name: string }[];
  entries: Entry[];
  destinations: { id: string; label: string }[];
};
export type SourceListing = {
  source: Source;
  entries: Entry[];
  breadcrumbs: { name: string; path: string }[];
  offline: boolean;
};
export type SearchResults = {
  query: string;
  entries: Entry[];
  total: number;
  next_offset: number | null;
};
export type Session = { username: string; csrf_token: string };
export type UploadResult = {
  uploaded: Entry[];
  failed: { name: string; detail: string; status_code: number }[];
};
