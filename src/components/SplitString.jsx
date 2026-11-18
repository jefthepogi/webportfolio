import { useMemo } from "react";
import "../styles/SplitString.css";

const STYLE_COUNT = 5;

export default function SplitString({ text }) {
  const words = useMemo(() => {
    return text.split(" ").map((word) =>
      Array.from(word).map((char) => ({
        char,
        styleId: Math.floor(Math.random() * STYLE_COUNT) + 1,
      }))
    );
  }, [text]);

  return (
    <h1 className="ransom-heading" aria-label={text}>
      {words.map((letters, wordIndex) => (
        <span key={wordIndex} className="word" aria-hidden="true">
          {letters.map((item, charIndex) => (
            <span
              key={charIndex}
              className={`char style-${item.styleId}`}
            >
              {item.char}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}