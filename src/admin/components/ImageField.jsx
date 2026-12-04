import { useRef, useState } from "react";
import { api } from "../api.js";
import { img } from "../../lib/img.js";
import ImagePreview from "./ImagePreview.jsx";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const fileName = (url) => { try { return decodeURIComponent(new URL(url, window.location.href).pathname.split("/").pop()); } catch { return url; } };

// One image field: URL box, clickable thumbnail, upload button and a preview modal.
//   onUploaded(url)  tells the form about files uploaded this session, so it can clean them up on cancel
export default function ImageField({ id, label, value, onChange, uploads, onUploaded }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [broken, setBroken] = useState("");      // the URL that failed to load
  const [size, setSize] = useState("");
  const rowFile = useRef(null);     // separate refs: the modal copy unmounts when closed and must not clear the row one
  const modalFile = useRef(null);

  // Ask the Worker to delete a file from ImageKit. It only does so when WE uploaded the file and no
  // saved record still uses it, so calling this on a saved record's current image is harmless.
  const release = (url) => {
    if (url) api(`/upload?url=${encodeURIComponent(url)}`, { method: "DELETE" }).catch(() => {});
  };

  const pick = async (file) => {
    if (!file) return;
    setBusy(true); setError("");
    try {
      const { url } = await api("/upload", { method: "POST", raw: file, headers: { "Content-Type": file.type } });
      const previous = value;
      onChange(url);
      onUploaded?.(url);
      if (previous && previous !== url) release(previous);   // the replaced file goes away (saved originals go on save)
    } catch (e) { setError(e.message); }
    finally { setBusy(false); for (const r of [rowFile, modalFile]) if (r.current) r.current.value = ""; }
  };

  const remove = () => { release(value); onChange(""); setOpen(false); };
  const copy = () => navigator.clipboard?.writeText(value).catch(() => {});
  const isBroken = broken === value;

  const picker = (ref) => uploads && (
    <>
      <input ref={ref} type="file" accept={ACCEPT} hidden onChange={(e) => pick(e.target.files[0])} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? "Uploading…" : value ? "Replace…" : "Upload…"}
      </button>
    </>
  );

  return (
    <div className="admin-image">
      <input id={id} type="text" value={value} placeholder={uploads ? "https://… or upload a file" : "https://…"}
        onChange={(e) => onChange(e.target.value)} />
      <div className="admin-image-row">
        {value ? (
          <button type="button" className="admin-thumb" onClick={() => setOpen(true)} aria-label={`Preview ${label}`}>
            {isBroken ? <span>can't load</span>
              : <img src={img(value, { w: 240 })} alt="" onError={() => setBroken(value)} />}
          </button>
        ) : <span className="admin-thumb is-empty">no image</span>}
        {picker(rowFile)}
        {value && <button type="button" onClick={() => setOpen(true)}>Preview</button>}
      </div>
      {error && <small className="admin-error">{error}</small>}

      <ImagePreview open={open} onClose={() => setOpen(false)} title={label}>
        <div className="admin-stage">
          {isBroken
            ? <p className="admin-error">This image could not be loaded. Check the URL.</p>
            : <img src={img(value, { w: 1400 })} alt={`${label} preview`}
                onLoad={(e) => setSize(`${e.target.naturalWidth} × ${e.target.naturalHeight}`)}
                onError={() => setBroken(value)} />}
        </div>
        <p className="admin-meta">{fileName(value)}{size && !isBroken ? ` · ${size}` : ""}</p>
        <div className="admin-actions">
          {picker(modalFile)}
          <button type="button" onClick={remove}>Remove</button>
          <button type="button" onClick={copy}>Copy URL</button>
          <a href={value} target="_blank" rel="noopener noreferrer">Open original</a>
        </div>
        {error && <p className="admin-error">{error}</p>}
      </ImagePreview>
    </div>
  );
}
