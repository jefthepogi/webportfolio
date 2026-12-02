// ImageKit helper. Store the FULL ImageKit URL in the database (paste it from the media library,
// or let the admin upload button fill it in) and ask for the size you need at display time.
//
// URL shape: https://ik.imagekit.io/<your_id>/path/file.jpg?tr=w-300,h-400
const ENDPOINT = "https://ik.imagekit.io/qiawomvzg"; 

/** img(url, { w: 300 })  ->  resized, compressed, best-format version of an ImageKit image. */
export function img(src, { w, h, q = 80 } = {}) {
  if (!src || !src.startsWith(ENDPOINT)) return src ?? "";     // local /assets files and other hosts pass through unchanged
  const tr = [w && `w-${w}`, h && `h-${h}`, q && `q-${q}`, "f-auto"].filter(Boolean).join(",");
  return `${src}${src.includes("?") ? "&" : "?"}tr=${tr}`;
}

/** srcSet(url, [200, 400, 800])  ->  value for <img srcSet>, so phones download small files. */
export const srcSet = (src, widths) => widths.map((w) => `${img(src, { w })} ${w}w`).join(", ");
