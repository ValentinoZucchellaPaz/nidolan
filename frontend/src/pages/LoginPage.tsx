/** Formulario de acceso del usuario único. */
import { useState, type FormEvent } from "react";
import { ApiError, api } from "../api/client";
import type { Session } from "../api/types";
import femaleIcon from "../assets/nidolan-female-icon.png";

export function LoginPage({
  onLogin,
}: {
  onLogin: (session: Session) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await api<Session>("/session", "POST", { username, password }));
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 401
          ? "Usuario o contraseña incorrectos."
          : "No se pudo conectar con el servidor. Volvé a intentar.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <section className="login-panel">
        <h1 className="brand login-brand">
          <img className="brand-mark" src="/nidolan-icon.png" alt="" />
          <span>NidoLAN</span>
          <img className="brand-mark female-mark" src={femaleIcon} alt="" />
        </h1>
        <h2 className="login-tagline">Tus archivos, en tu casa.</h2>
        <p className="login-intro">Ingresá para abrir tu espacio en la red local.</p>
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        <form className="login-form" onSubmit={submit}>
          <label>
            Usuario
            <input
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <button className="button primary" type="submit" disabled={busy}>
            {busy ? "Ingresando…" : "Ingresar"}
          </button>
        </form>
      </section>
    </main>
  );
}
