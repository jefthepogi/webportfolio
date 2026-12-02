import "../styles/shelf.css"
import { useApi } from "../lib/useApi.js";

export default function Shelf() {
  // const { data } = useApi("/api/books");

  return (
    <div className="library">
      <div className="bookshelf">

      </div>
      <div className="preview-info">1</div>
    </div>
  );
}

function Book({url, name}) {
  return (
    <div className="book-cover">
      <img src={url} alt={`book-cover-of-${name}`} />
    </div>
  )
}