import { useEffect, useSyncExternalStore } from "react";
import { site } from "./config";

/* ---------- location store ---------- */
function subscribe(cb) {
  window.addEventListener("popstate", cb);      // back / forward buttons
  window.addEventListener("navigate", cb);      // our own pushState calls
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener("navigate", cb);
  };
}
const normalize = (p) => p.replace(/\/+$/, "") || "/";
const getPath = () => normalize(window.location.pathname);

export const usePath = () => useSyncExternalStore(subscribe, getPath);

/* ---------- navigation ---------- */
export function navigate(to, { replace = false } = {}) {
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (to === current) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", to);
  window.dispatchEvent(new Event("navigate"));
  window.scrollTo(0, 0);
}

// Use for any URL that might be internal ("/about") or external ("https://…").
export function go(url) {
  if (url.startsWith("/")) navigate(url);
  else window.location.href = url;
}

/* ---------- links ---------- */
export function Link({ to, onClick, ...props }) {
  const handle = (e) => {
    onClick?.(e);
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
    if (e.defaultPrevented || modified || props.target === "_blank") return;
    e.preventDefault();               // keep ctrl/cmd-click opening a new tab
    navigate(to);
  };
  return <a {...props} href={to} onClick={handle} />;
}

export function NavLink({ to, ...props }) {
  const path = usePath();
  return <Link {...props} to={to} aria-current={path === to ? "page" : undefined} />;
}

/* ---------- route matching ---------- */
// "/post/:id" vs "/post/42" returns { id: "42" }, otherwise null
function match(pattern, path) {
  const a = pattern.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function Router({ routes, fallback: NotFound }) {
  const path = usePath();

  let found = null;
  for (const route of routes) {
    const params = match(route.path, path);
    if (params) { found = { route, params }; break; }
  }

  useEffect(() => {
    document.title = found?.route.title ? `${found.route.title} | ${site.name}` : `not found | ${site.name}`;
  }, [found?.route.title]);

  if (!found) return <NotFound />;
  const { Page } = found.route;
  return <Page params={found.params} />;
}