"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useProgress } from "@react-three/drei";
import { clamp01, readScroll, story } from "@/three/story";
import { MARK, MARK_BOX } from "@/lib/brand";

const Stage = dynamic(() => import("@/three/Stage"), { ssr: false });

/** Wires scroll + pointer into the story and fades each beat's copy with it. */
export function Experience() {
  const [gl, setGl] = useState<boolean | null>(null);
  useEffect(() => {
    let ok = false;
    try { ok = !!document.createElement("canvas").getContext("webgl2"); } catch {}
    setGl(ok);
    if (!ok) document.documentElement.classList.add("no-gl", "is-live");
    story.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sections = [...document.querySelectorAll<HTMLElement>("[data-beat]")];
    const steps = [...document.querySelectorAll<HTMLElement>("[data-step]")];
    const iTeach = sections.findIndex((s) => s.dataset.beat === "teach");
    let raf = 0;
    const tick = () => {
      readScroll(sections);
      sections.forEach((el, i) => {
        const d = Math.abs(story.beat - i), v = 1 - clamp01((d - 0.12) / 0.4);
        el.style.setProperty("--v", v.toFixed(3));
        el.dataset.on = String(v > 0.02);
      });
      const here = sections[Math.round(story.beat)];
      document.documentElement.dataset.tone = here.matches(".dark, .reel") ? "dark" : "light";
      const st = Math.min(2, Math.floor(story.local[iTeach] * 3));
      steps.forEach((el, i) => { el.dataset.active = String(i === st); });
      raf = 0;
    };
    const ask = () => { raf ||= requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      story.pointer.x = (e.clientX / innerWidth) * 2 - 1; story.pointer.y = (e.clientY / innerHeight) * 2 - 1;
    };
    tick();
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", ask); removeEventListener("resize", ask); removeEventListener("pointermove", move); };
  }, []);
  return <>{gl && <Stage />}{gl && <Loader />}</>;
}

/** The mark fills with load progress, then hands over to the same mark on the robot's face. */
function Loader() {
  const { progress } = useProgress();
  const [gone, setGone] = useState(false), started = useRef(false);
  useEffect(() => {
    const go = () => {
      if (started.current) return;
      started.current = true;
      document.documentElement.classList.add("has-stage");
      const skip = story.calm || scrollY > innerHeight * 0.5;
      setTimeout(() => {
        setGone(true);
        if (skip) { story.intro = 1; document.documentElement.classList.add("is-live"); return; }
        const t0 = performance.now() + 350, dur = 2600;
        const run = (t: number) => {
          story.intro = clamp01((t - t0) / dur);
          if (story.intro > 0.42) document.documentElement.classList.add("is-live");
          if (story.intro < 1) requestAnimationFrame(run);
        };
        requestAnimationFrame(run);
      }, skip ? 0 : 450);
    };
    if (story.ready) go();
    addEventListener("mechron:ready", go);
    return () => removeEventListener("mechron:ready", go);
  }, []);
  return (
    <div className="loader" data-gone={gone} role="status" aria-label="Loading">
      <svg viewBox={`0 0 ${MARK_BOX.w} ${MARK_BOX.h}`} aria-hidden>
        <clipPath id="fill"><rect width={MARK_BOX.w * (gone ? 1 : progress / 100)} height={MARK_BOX.h} /></clipPath>
        <path d={MARK} fill="#1c1e20" /><path d={MARK} fill="#e8f5ff" clipPath="url(#fill)" />
      </svg>
    </div>
  );
}
