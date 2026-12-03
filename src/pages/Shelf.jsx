import "../styles/shelf.css"
import { useApi } from "../lib/useApi.js";
import { img, srcSet } from "../lib/img.js";  

export default function Shelf() {
  const { data: books, loading, error } = useApi("/api/books");
  console.log(error);
  return (
    <div className="library">
      <div className="bookshelf">
      </div>
      <div className="preview-info">1</div>
    </div>
  );
}

function Book({ b }) {
  return (
    <div className="book-cover">
      <img src={img(b.image_url, { w: 200 })}
           srcSet={srcSet(b.image_url, [100, 200, 400])} sizes="100px"
           alt={b.title} loading="lazy" /> 
    </div>
  )
}