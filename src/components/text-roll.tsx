"use client";
// Skiper UI "Text roll navigation" (skiper58, free tier) — https://skiper-ui.com/v1/skiper58
// Adapted: hover/focus driven by the parent link, real text kept for screen readers.
import { motion } from "motion/react";

const STAGGER = 0.018;
const row = (text: string, from: string, to: string) =>
  text.split("").map((l, i) => (
    <motion.span key={i} className="inline-block whitespace-pre" variants={{ initial: { y: from }, hovered: { y: to } }} transition={{ ease: [0.6, 0, 0.1, 1], duration: 0.42, delay: STAGGER * i }}>{l}</motion.span>
  ));

export function RollLink({ href, children, className, external }: { href: string; children: string; className?: string; external?: boolean }) {
  return (
    <motion.a href={href} initial="initial" whileHover="hovered" whileFocus="hovered" className={className} {...(external ? { target: "_blank", rel: "noopener" } : {})}>
      <span className="sr-only">{children}</span>
      <span aria-hidden className="relative block overflow-hidden leading-[1.25]">
        <span className="block">{row(children, "0%", "-110%")}</span>
        <span className="absolute inset-0 block">{row(children, "110%", "0%")}</span>
      </span>
    </motion.a>
  );
}
