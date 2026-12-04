import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Works from "./pages/Works.jsx";
import Contact from "./pages/Contact.jsx";
import Shelf from "./pages/Shelf.jsx";
import Links from "./pages/Links.jsx";
import Admin from "./admin/Admin.jsx"

export const routes = [
  { path: "/",          Page: Home,  title: "home",  label: "home", icon: "", nav: false },
  { path: "/about",     Page: About, title: "about", label: "bout me", icon: "/assets/About-me.webp", nav: true },
  { path: "/works",     Page: Works,  title: "works",  label: "Works",  icon: "/assets/Works.webp", nav: true },
  { path: "/contact",   Page: Contact, title: "contact", label: "Contact", icon:"/assets/Contact.webp", nav: true },
  { path: "/shelf",     Page: Shelf,  title: "shelf",  label: "Shelf",  icon:"/assets/Shelf.webp",nav: true },
  { path: "/links",     Page: Links, title: "links", label: "Links", icon:"/assets/Works.webp",nav: true },

  { path: "/admin",           Page: Admin, title: "admin", label: "Admin", icon: "", nav: false },
  { path: "/admin/:resource", Page: Admin, title: "admin", label: "Admin", icon: "", nav: false },
  // dynamic route, hidden from the nav:
  // { path: "/post/:id", Page: Post, title: "post" },
];