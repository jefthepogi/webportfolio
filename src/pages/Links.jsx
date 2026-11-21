import { useEffect, useMemo, useRef, useState } from "react";
import { groups } from "../config.js"; // offload to a database soon
import { go } from "../router.jsx";

export default function Links() {
    // useClock, query, searchRef, filtered, openFirst (and the hotkey effect) move here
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


    // Enter opens the first visible link.
    const openFirst = (e) => {
        e.preventDefault();
        const first = filtered[0]?.links[0];
        if (first) go(first.url);
    };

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
  
    return (
        <>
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


        <div className="links-body">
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
        </div>
      </>
    );
  }