
import { Router, NavLink } from "./router.jsx";
import { site, buttons } from "./config.js"; // offload to a database soon

import { Clock, Calendar } from "./components/Datetime.jsx";
import SplitString from "./components/Cutout.jsx";
import { routes } from "./routes.js";
import NotFound from "./pages/NotFound.jsx";



export default function App() {

  return (
    <div className="page">
      <header className="box header" style={{width: "20vw"}}>
        <SplitString text={site.title}></SplitString>
        {/* <p className="tagline" >{site.tagline}</p> */}
        {/* <div className="marquee" aria-hidden="true">
          <span>{site.marquee}</span>
          <span>{site.marquee}</span>
        </div> */}
        <nav className="nav" aria-label="Main">
          <ul>
            {routes.filter((r) => r.nav).splice(1).map((r) => ( // .splice(1) removes route home, since its not necessary
              <li key={r.path}>
                <img src={r.icon}/><NavLink to={r.path}>{r.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div style={{display: "flex", flexDirection: "row", marginTop: "2rem"}}>
          <div className="contain-image" style={{transform: " rotateZ(-8deg)"}}>
            <img src="/assets/pocketwatch.png"/>
            <Clock></Clock>
          </div>
          <div className="contain-image">
            <img src="/assets/calendar.webp"/>
            <Calendar></Calendar>
          </div>
        </div>
      </header>



      <main>
        <Router routes={routes} fallback={NotFound} />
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
