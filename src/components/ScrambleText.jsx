import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export default function ScrambleText({ text }) {
  const output = useRef(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      if (output.current) output.current.textContent = text;
      return;
    }

    const animation = animate(0, 1, {
      duration: 0.9,
      ease: "linear",
      onUpdate: (progress) => {
        if (!output.current) return;
        const revealed = Math.floor(progress * text.length);
        const frame = Math.floor(progress * 12);
        output.current.textContent = Array.from(text, (letter, index) => {
          if (index < revealed || /\s/.test(letter)) return letter;
          return characters[(index * 7 + frame * 11) % characters.length];
        }).join("");
      },
      onComplete: () => {
        if (output.current) output.current.textContent = text;
      },
    });

    return () => animation.stop();
  }, [text, reduceMotion]);

  return (
    <strong className="scramble-text" aria-label={text}>
      <span className="scramble-text-size" aria-hidden="true">
        {text}
      </span>
      <span ref={output} className="scramble-text-output" aria-hidden="true">
        {text}
      </span>
    </strong>
  );
}
