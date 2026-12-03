"use client";
import { useEffect, useRef, useState } from "react";
import { story } from "@/three/story";
import { SlidingNumber } from "./sliding-number";

// Reading taken from the T-799 card in Mechron's own control plane (video "physical AI - p2").
const ROWS = [["Pitch", 28, 3.71], ["Roll", 26, 0.8], ["Yaw", 26, 0], ["Elbow", 24, 0.01], ["Wrist", 25, 0.01], ["Gripper", 26, 0]] as const;

export function ControlPlane() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false), [on, setOn] = useState(-1);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const pick = (i: number) => { setOn(i); story.highlight = i; };
  return (
    <div ref={ref} className="plane">
      <div className="plane-top">
        <p><b><SlidingNumber value={seen ? 48.51 : 0} decimals={2} /></b><span>volts on the bus</span></p>
        <p><b><SlidingNumber value={seen ? 4.5 : 0} decimals={1} /></b><span>amps drawn</span></p>
      </div>
      <ul onMouseLeave={() => pick(-1)}>
        {ROWS.map(([name, temp, amps], i) => (
          <li key={name}>
            <button type="button" aria-pressed={on === i} onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onBlur={() => pick(-1)} onClick={() => pick(i)}>
              <span>{name}</span>
              <span className="bar"><i style={{ transform: `scaleX(${seen ? temp / 50 : 0})` }} /></span>
              <span className="num"><SlidingNumber value={seen ? temp : 0} /> °C</span>
              <span className="num"><SlidingNumber value={seen ? amps : 0} decimals={2} /> A</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="plane-note">One reading from T-799. The bar fills at 50 °C, where the alert fires.</p>
    </div>
  );
}
