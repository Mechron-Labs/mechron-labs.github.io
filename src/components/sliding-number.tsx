"use client";
// "Sliding Number" by ibelick (21st.dev / motion-primitives, MIT).
// Adapted: fixed decimals, em-based offsets instead of a measure hook.
import { type MotionValue, motion, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";

function Glyph({ mv, n }: { mv: MotionValue<number>; n: number }) {
  const y = useTransform(mv, (v) => {
    const off = (10 + n - (v % 10)) % 10;
    return `${(off > 5 ? off - 10 : off) * 100}%`;
  });
  return <motion.span style={{ y }} className="absolute inset-0 flex items-center justify-center">{n}</motion.span>;
}
function Digit({ value }: { value: number }) {
  const mv = useSpring(0, { stiffness: 120, damping: 20, mass: 0.6 });
  useEffect(() => { mv.set(value); }, [mv, value]);
  return (
    <span className="relative inline-block w-[1ch] overflow-y-clip tabular-nums tracking-normal">
      <span className="invisible">0</span>
      {Array.from({ length: 10 }, (_, n) => <Glyph key={n} mv={mv} n={n} />)}
    </span>
  );
}
export function SlidingNumber({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const text = value.toFixed(decimals);
  return (
    <span>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex tracking-normal">{text.split("").map((c, i) => (c === "." ? <span key={i}>.</span> : <Digit key={i} value={+c} />))}</span>
    </span>
  );
}
