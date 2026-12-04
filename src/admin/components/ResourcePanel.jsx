import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import Form from "./Form.jsx";

// A generic table + editor for any resource in worker/resources.js.
export default function ResourcePanel({ resource, uploads }) {
  const [rows, setRows] = useState(null);
  const [lookups, setLookups] = useState({});
  const [editing, setEditing] = useState(null); // null | "new" | row
  const [error, setError] = useState("");

  const columns = resource.fields.filter((f) => f.list);
  const relations = resource.fields.filter((f) => f.type === "relation");

  const load = useCallback(async () => {
    try {
      setRows(await api(`/${resource.key}`));
      const entries = await Promise.all(relations.map(async (f) => [f.to, await api(`/${f.to}`)]));
      setLookups(Object.fromEntries(entries));
      setError("");
    } catch (e) { setError(e.message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.key]);

  useEffect(() => { setRows(null); setEditing(null); load(); }, [load]);

  const remove = async (row) => {
    if (!window.confirm("Delete this entry?")) return;
    try { await api(`/${resource.key}/${row[resource.pk]}`, { method: "DELETE" }); load(); }
    catch (e) { setError(e.message); }
  };

  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
    try { await api(`/${resource.key}/reorder`, { method: "POST", body: { ids: next.map((r) => r[resource.pk]) } }); }
    catch (e) { setError(e.message); load(); }
  };

  const cell = (f, row) => {
    const v = row[f.name];
    if (f.type === "boolean") return v ? "yes" : "no";
    if (f.type === "relation") return lookups[f.to]?.find((o) => o.id === v)?.[f.toLabel] ?? v;
    return v ?? "";
  };

  if (editing) {
    return <Form resource={resource} row={editing === "new" ? null : editing} lookups={lookups} uploads={uploads}
      onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />;
  }

  return (
    <section className="box">
      <div className="admin-bar">
        <h2>{resource.label}</h2>
        <button onClick={() => setEditing("new")}>+ New</button>
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {!rows ? <p>Loading…</p> : rows.length === 0 ? <p>Nothing here yet.</p> : (
        <div className="admin-scroll">
          <table className="admin-table">
            <thead><tr>{columns.map((f) => <th key={f.name}>{f.label}</th>)}<th /></tr></thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row[resource.pk]} className={row.published === 0 ? "is-draft" : undefined}>
                  {columns.map((f) => <td key={f.name} className="admin-cell">{cell(f, row)}</td>)}
                  <td className="admin-row-actions">
                    {resource.sortable && <>
                      <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                      <button aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</button>
                    </>}
                    <button onClick={() => setEditing(row)}>Edit</button>
                    <button onClick={() => remove(row)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
