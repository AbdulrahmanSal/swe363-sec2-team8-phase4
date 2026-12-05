import {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
} from "react";
import "./admin.css";
const Context = createContext(null);
const collections = [
  "users",
  "vendors",
  "categories",
  "requests",
  "offers",
  "announcements",
  "matches",
  "events",
  "activity",
];
export function AdminModuleProvider({ auth, data, navigate, children }) {
  const [toast, setToast] = useState("");
  const timer = useRef();
  const notify = useCallback((message) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(""), 4500);
  }, []);
  const mutate = async (action, collection, ...args) => {
    if (auth?.user?.role !== "admin")
      throw new Error("Administrator permission is required.");
    if (typeof data[action] !== "function")
      throw new Error(`DataContext.${action} is unavailable.`);
    const result = await data[action](collection, ...args);
    if (result?.ok === false)
      throw new Error(
        Object.values(result.errors || {}).join(" ") ||
          "The data action failed.",
      );
    return result;
  };
  // Audit entries are written by the server, never accepted as client-authored records.
  const audit = async () => {};
  const normalized = Object.fromEntries(
    collections.map((k) => [k, Array.isArray(data?.[k]) ? data[k] : []]),
  );
  return (
    <Context.Provider
      value={{
        ...normalized,
        dashboard: data.dashboard,
        user: auth?.user,
        navigate:
          navigate ||
          ((to) => {
            window.location.hash = to;
          }),
        add: (c, i) => mutate("add", c, i),
        update: (c, id, v) => mutate("update", c, id, v),
        remove: (c, id) => mutate("remove", c, id),
        reviewEvent: (id, decision, reason) => data.reviewEvent(id, decision, reason),
        audit,
        notify,
      }}
    >
      <div className="mh-admin">
        {data.loading && <section className="mh-panel" role="status">Loading admin data…</section>}
        {data.error && <section className="mh-panel" role="alert"><h2>Admin data could not be refreshed</h2><p>{data.error.message}</p>{data.error.status === 401 && <p>Sign in through the API to continue. The Phase 4 demo switcher does not create an API session.</p>}<button className="mh-btn" onClick={data.reload}>Try again</button></section>}
        {(!data.loading || data.dashboard) && (!data.error || data.dashboard) && children}
        <div className="mh-toast" role="status" aria-live="polite">
          {toast}
        </div>
      </div>
    </Context.Provider>
  );
}
export function useAdmin() {
  const c = useContext(Context);
  if (!c)
    throw new Error(
      "Wrap these pages in AdminModuleProvider using the team useAuth() and useData() hooks.",
    );
  return c;
}
export function AdminGuard({ children }) {
  const a = useAdmin();
  return a.user?.role === "admin" ? (
    children
  ) : (
    <section className="mh-empty">
      <h1>Access restricted</h1>
      <p>Only administrators can open this workspace.</p>
      <button className="mh-btn" onClick={() => a.navigate("/login")}>
        Go to login
      </button>
    </section>
  );
}
