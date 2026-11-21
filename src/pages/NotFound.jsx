import { Link } from "../router.jsx";
export default function NotFound() {
  return (
    <section className="box">
      <h2>404</h2>
      <p>That page doesn't exist. <Link to="/">Go home</Link>.</p>
    </section>
  );
}