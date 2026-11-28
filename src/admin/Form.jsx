import { useState } from "react";
import { api } from "./api.js";

// Builds a form from the field definitions in worker/resources.js.
export default function Form({ resource, row, lookups, uploads, onSaved, onCancel }) {
  const editing = !!row;
  const visible = resource.fields.filter((f) => !f.hidden);
  const [values, setValues] = useState(() =>
    Object.fromEntries(visible.map((f) => [f.name, row?.[f.name] ?? (f.type === "boolean" ? !!f.default : f.default ?? "")]))
  );
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (name, v) => setValues((s) => ({ ...s, [name]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage("");
    const payload = {};
    for (const f of visible) if (!(editing && f.name === resource.pk)) payload[f.name] = values[f.name];
    try {
      const path = editing ? `/${resource.key}/${row[resource.pk]}` : `/${resource.key}`;
      await api(path, { method: editing ? "PUT" : "POST", body: payload });
      onSaved();
    } catch (err) {
      setErrors(err.details || {});
      setMessage(err.message);
      setBusy(false);
    }
  };

  const upload = async (name, file) => {
    if (!file) return;
    try {
      const { url } = await api("/upload", { method: "POST", raw: file, headers: { "Content-Type": file.type } });
      set(name, url);
    } catch (err) { setErrors((s) => ({ ...s, [name]: err.message })); }
  };

  const input = (f) => {
    const v = values[f.name];
    const id = `f-${f.name}`;
    switch (f.type) {
      case "textarea": return <textarea id={id} rows={f.name === "body" ? 10 : 4} value={v} onChange={(e) => set(f.name, e.target.value)} />;
      case "boolean": return <input id={id} type="checkbox" checked={!!v} onChange={(e) => set(f.name, e.target.checked)} />;
      case "select": return <select id={id} value={v} onChange={(e) => set(f.name, e.target.value)}>{f.options.map((o) => <option key={o}>{o}</option>)}</select>;
      case "relation": return (
        <select id={id} value={v} onChange={(e) => set(f.name, e.target.value)}>
          <option value="">— choose —</option>
          {(lookups[f.to] ?? []).map((o) => <option key={o.id} value={o.id}>{o[f.toLabel]}</option>)}
        </select>
      );
      case "image": return (
        <div className="admin-image">
          <input id={id} type="text" value={v} placeholder="https://… or upload" onChange={(e) => set(f.name, e.target.value)} />
          {uploads && <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => upload(f.name, e.target.files[0])} />}
          {v && <img src={v} alt="" />}
        </div>
      );
      case "number": return <input id={id} type="number" value={v} onChange={(e) => set(f.name, e.target.value)} />;
      default: return <input id={id} type="text" value={v} maxLength={f.max} placeholder={f.type === "date" ? "YYYY-MM-DD" : undefined}
        disabled={editing && f.name === resource.pk} onChange={(e) => set(f.name, e.target.value)} />;
    }
  };

  return (
    <form className="admin-form box" onSubmit={submit}>
      <h3>{editing ? "Edit" : "New"} · {resource.label}</h3>
      {visible.map((f) => (
        <div className={`admin-field ${f.type === "boolean" ? "is-check" : ""}`} key={f.name}>
          <label htmlFor={`f-${f.name}`}>{f.label}{f.required && " *"}</label>
          {input(f)}
          {f.help && <small>{f.help}</small>}
          {errors[f.name] && <small className="admin-error">{errors[f.name]}</small>}
        </div>
      ))}
      {message && <p className="admin-error" role="alert">{message}</p>}
      <div className="admin-actions">
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
