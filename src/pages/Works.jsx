import { useApi } from "../lib/useApi.js";
import "../styles/contents.css";

export default function Works() {
  const { data, loading, error } = useApi("/api/works");
  if (loading) return <section className="box"><p>loading…</p></section>;
  if (error) return <section className="box"><p>couldn't load works.</p></section>;
  if (!data.length) return <section className="box"><p>nothing here yet.</p></section>;
  return (
    <div className="works">
      {data.map((w) => (
        <article className="box work" key={w.id}>
          {w.cover_url && <img src={w.cover_url} alt="" loading="lazy" />}
          <h2>{w.title}{w.year ? ` (${w.year})` : ""}</h2>
          {w.summary && <p>{w.summary}</p>}
          {w.tags && <p className="tags">{w.tags}</p>}
          <p>
            {w.project_url && <a href={w.project_url}>view</a>}
            {w.project_url && w.repo_url && " · "}
            {w.repo_url && <a href={w.repo_url}>source</a>}
          </p>
        </article>
      ))}
    </div>
  );
}
