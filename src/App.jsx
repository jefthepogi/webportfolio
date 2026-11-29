
import { Router, NavLink } from "./router.jsx";
import { site, buttons } from "./config.js"; // offload to a database soon

import { Clock, Calendar } from "./components/Datetime.jsx";
import SplitString from "./components/Cutout.jsx";
import { routes } from "./routes.js";
import NotFound from "./pages/NotFound.jsx";

import { useApi } from "./lib/useApi.js";


export default function App() {

  const { data } = useApi("/api/site");
  const s = { ...site, lastUpdated: site.lastUpdated, ...(data?.settings ?? {}) };
  const badgeList = data?.badges ?? buttons;  

  return (
    <div className="page">
      <header className="box">
        <SplitString text={s.title}></SplitString>
        {/* <p className="tagline" >{site.tagline}</p> */}
        {/* <div className="marquee" aria-hidden="true">
          <span>{site.marquee}</span>
          <span>{site.marquee}</span>
        </div> */}
        <nav className="nav" aria-label="Main">
          <ul>
            {routes.filter((r) => r.nav).map((r) => (
              <li key={r.path}>
                <img src={r.icon}/><NavLink to={r.path}>{r.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="widgets">
          <div className="contain-image tilt">
            <img src="/assets/pocketwatch.png" alt="" width="326px" height="397px" />
            <Clock />
          </div>
          <div className="contain-image">
            <img src="/assets/calendar.webp" alt="" width="128px" height="128px" />
            <Calendar />
          </div>
        </div>
      </header>

      <main>
        <Router routes={routes} fallback={NotFound} />
      </main>

      <footer className="box main-footer">
        <div className="buttons">
          {badgeList.map((b) => (
            <a className="badge" href={b.url} key={b.label}>{b.label}</a>
          ))}
        </div>
        <p>
          you are visitor #<span className="counter">{String(s.visitors).padStart(6, "0")}</span>
          {" "}| last updated {s.lastUpdated}
        </p>
      </footer>
    </div>
  );
}
