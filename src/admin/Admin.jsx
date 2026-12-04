import { useEffect, useState } from "react";
import { Link } from "../router.jsx";
import { api, getToken, setToken } from "./api.js";
import ResourcePanel from "./components/ResourcePanel.jsx";
import "./admin.css";

export default function Admin({ params }) {
  const [token, setTok] = useState(getToken());
  const [draft, setDraft] = useState("");
  const [schema, setSchema] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    api("/schema")
      .then((s) => { setSchema(s); setError(""); })
      .catch((e) => {
        if (e.status === 401) { setToken(""); setTok(""); setError("Wrong token."); } else setError(e.message);
      });
  }, [token]);

  const logout = () => { setToken(""); setTok(""); setSchema(null); };

  if (!token) {
    return (
      <form className="box admin-login" onSubmit={(e) => { e.preventDefault(); setToken(draft); setTok(draft); setDraft(""); }}>
        <h2>admin</h2>
        <label htmlFor="tok">Admin token</label>
        <input id="tok" type="password" autoComplete="current-password" value={draft} onChange={(e) => setDraft(e.target.value)} />
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button type="submit">Sign in</button>
      </form>
    );
  }
  if (!schema) return <section className="box"><p>{error || "Loading…"}</p></section>;

  const current = schema.resources.find((r) => r.key === params.resource) ?? schema.resources[0];

  return (
    <div className="admin">
      <nav className="box admin-nav" aria-label="Content types">
        <ul>
          {schema.resources.map((r) => (
            <li key={r.key}><Link to={`/admin/${r.key}`} aria-current={r.key === current.key ? "page" : undefined}>{r.label}</Link></li>
          ))}
        </ul>
        <button onClick={logout}>Sign out</button>
      </nav>
      <ResourcePanel key={current.key} resource={current} uploads={schema.uploads} />
    </div>
  );
}
