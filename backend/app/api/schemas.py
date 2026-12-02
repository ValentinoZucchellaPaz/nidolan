"""Contratos JSON compartidos por las rutas de la API."""

from typing import Literal

from pydantic import BaseModel, Field


class Entry(BaseModel):
    id: str | None
    parent_id: str | None
    source_id: str | None
    path: str | None
    name: str
    kind: Literal["file", "folder"]
    size_bytes: int
    updated_at: str
    favorite: bool
    tags: list[str]
    location: str


class Crumb(BaseModel):
    name: str
    id: str | None = None
    path: str | None = None


class Folder(BaseModel):
    id: str | None
    name: str


class Destination(BaseModel):
    id: str
    label: str


class DriveListing(BaseModel):
    folder: Folder
    breadcrumbs: list[Crumb]
    entries: list[Entry]
    destinations: list[Destination]


class SourceInfo(BaseModel):
    id: str
    name: str
    available: bool


class SourceListing(BaseModel):
    source: SourceInfo
    entries: list[Entry]
    breadcrumbs: list[Crumb]
    offline: bool


class EntryWithParents(Entry):
    parents: list[Crumb]


class SearchResults(BaseModel):
    query: str
    entries: list[EntryWithParents]
    total: int
    next_offset: int | None


class LoginBody(BaseModel):
    username: str
    password: str


class SessionInfo(BaseModel):
    username: str
    csrf_token: str


class NameBody(BaseModel):
    name: str


class FolderBody(NameBody):
    parent_id: str | None = None


class MoveBody(BaseModel):
    parent_id: str | None = None


class FavoriteBody(BaseModel):
    favorite: bool


class TagsBody(BaseModel):
    tags: list[str] = Field(max_length=10)


class UploadFailure(BaseModel):
    name: str
    detail: str
    status_code: int


class UploadResult(BaseModel):
    uploaded: list[Entry]
    failed: list[UploadFailure]
