/** Selector de vista compartido por todas las carpetas. */
export type BrowserView = "list" | "grid";

function ViewIcon({ view }: { view: BrowserView }) {
  return (
    <svg
      className="view-icon"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {view === "list" ? (
        <>
          <path d="M7 4h10M7 10h10M7 16h10" />
          <path d="M3 4h1M3 10h1M3 16h1" />
        </>
      ) : (
        <>
          <rect x="2.5" y="2.5" width="6" height="6" rx="1" />
          <rect x="11.5" y="2.5" width="6" height="6" rx="1" />
          <rect x="2.5" y="11.5" width="6" height="6" rx="1" />
          <rect x="11.5" y="11.5" width="6" height="6" rx="1" />
        </>
      )}
    </svg>
  );
}

export function ViewSwitch({
  view,
  onChange,
}: {
  view: BrowserView;
  onChange: (view: BrowserView) => void;
}) {
  return (
    <div className="view-switch" role="group" aria-label="Tipo de vista">
      {(["list", "grid"] as const).map((option) => (
        <button
          key={option}
          type="button"
          className={`button subtle ${view === option ? "current" : ""}`}
          aria-label={option === "list" ? "Lista" : "Cuadrícula"}
          aria-pressed={view === option}
          onClick={() => onChange(option)}
        >
          <ViewIcon view={option} />
          {/* <span className="view-label">
            {option === "list" ? "Lista" : "Cuadrícula"}
          </span> */}
        </button>
      ))}
    </div>
  );
}
