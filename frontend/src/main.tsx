/** Punto de entrada de React y rutas visibles para el usuario. */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { api, setSession } from "./api/client";
import type { Session } from "./api/types";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Shell } from "./components/Shell";
import type { BrowserView } from "./features/ViewSwitch";
import { BrowserPage } from "./pages/BrowserPage";
import { FavoritesPage } from "./pages/FavoritesPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { PreviewPage } from "./pages/PreviewPage";
import { SearchPage } from "./pages/SearchPage";
import { TrashPage } from "./pages/TrashPage";
import "./app.css";
import "./features.css";
import "./react.css";

const VIEW_KEY = "nidolan-browser-view:v1";

function savedView(): BrowserView {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

function App() {
  const [session, updateSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [logoutError, setLogoutError] = useState("");
  const [view, setView] = useState<BrowserView>(savedView);
  function changeView(next: BrowserView) {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* La preferencia sigue funcionando durante esta sesión. */
    }
  }
  function changeSession(next: Session | null) {
    setSession(next);
    updateSession(next);
  }
  useEffect(() => {
    api<Session>("/session")
      .then(changeSession)
      .catch(() => changeSession(null))
      .finally(() => setChecking(false));
    const expired = () => changeSession(null);
    window.addEventListener("nidolan-unauthorized", expired);
    return () => window.removeEventListener("nidolan-unauthorized", expired);
  }, []);
  useEffect(() => {
    const syncView = (event: StorageEvent) => {
      if (event.key === VIEW_KEY)
        setView(event.newValue === "grid" ? "grid" : "list");
    };
    window.addEventListener("storage", syncView);
    return () => window.removeEventListener("storage", syncView);
  }, []);
  async function logout() {
    setLogoutError("");
    try {
      await api<void>("/session", "DELETE");
      changeSession(null);
    } catch (cause) {
      setLogoutError(
        cause instanceof Error
          ? cause.message
          : "No se pudo cerrar la sesión. Volvé a intentar.",
      );
    }
  }
  if (checking) return <main className="login-page">Cargando NidoLAN…</main>;
  if (!session) return <LoginPage onLogin={changeSession} />;
  return (
    <Shell
      username={session.username}
      onLogout={logout}
      logoutError={logoutError}
    >
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/drive"
          element={
            <BrowserPage managed view={view} onViewChange={changeView} />
          }
        />
        <Route
          path="/drive/:folderId"
          element={
            <BrowserPage managed view={view} onViewChange={changeView} />
          }
        />
        <Route
          path="/sources/:sourceId/*"
          element={
            <BrowserPage
              managed={false}
              view={view}
              onViewChange={changeView}
            />
          }
        />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/trash" element={<TrashPage />} />
        <Route path="/preview/files/:fileId" element={<PreviewPage />} />
        <Route path="/preview/sources/:sourceId/*" element={<PreviewPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ErrorBoundary>,
);
