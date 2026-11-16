import { useEffect, useMemo, useRef, useState } from "react";
import { site, groups, buttons } from "./config.js";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function App() {
  const now = useClock();
  const [query, setQuery] = useState("");
  const searchRef = useRef(null);

  // Press "/" anywhere to jump to the search box.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && document.activeElement !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          links: g.links.filter((l) =>
            `${l.name} ${l.note ?? ""}`.toLowerCase().includes(q)
          ),
        }))
        .filter((g) => g.links.length > 0),
    [q]
  );

  // Enter opens the first visible link.
  const openFirst = (e) => {
    e.preventDefault();
    const first = filtered[0]?.links[0];
    if (first) window.location.href = first.url;
  };

  return (
    <div className="page">
      <header className="box header">
        <h1>{site.title}</h1>
        <p className="tagline">{site.tagline}</p>
        <div className="marquee" aria-hidden="true">
          <span>{site.marquee}</span>
          <span>{site.marquee}</span>
        </div>
      </header>

      <div className="toolbar">
        <section className="box clock" aria-label="Current time">
          <time dateTime={now.toISOString()}>
            {now.toLocaleTimeString()}
          </time>
          <span>{now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span>
        </section>

        <form className="box search" onSubmit={openFirst} role="search">
          <label htmlFor="q">search links (press / to focus)</label>
          <input
            id="q"
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="type to filter, enter to open"
            autoComplete="off"
          />
        </form>
      </div>

      <main>
        {filtered.length === 0 && (
          <p className="box empty">Nothing matches "{query}". Clear the search to see all links.</p>
        )}
        {filtered.map((g) => (
          <section className="box group" key={g.title}>
            <h2>{g.title}</h2>
            <ul className="links">
              {g.links.map((l) => (
                <li key={l.url}>
                  <a href={l.url}>{l.name}</a>
                  {l.note && <span className="note">{l.note}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>

      <footer className="box footer">
        <div className="buttons">
          {buttons.map((b) => (
            <a className="badge" href={b.url} key={b.label}>{b.label}</a>
          ))}
        </div>
        <p>
          you are visitor #<span className="counter">{String(site.visitors).padStart(6, "0")}</span>
          {" "}| last updated {site.lastUpdated}
        </p>
      </footer>
    </div>
  );
}
