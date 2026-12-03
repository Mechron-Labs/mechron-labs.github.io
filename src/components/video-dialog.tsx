"use client";
// "Hero Video Dialog" by dillionverma (21st.dev / Magic UI, MIT).
// Adapted: native <dialog> for focus trap and Esc, iframe only mounted while open.
import { Play, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function VideoDialog({ id, label, children, className }: { id: string; label: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) ref.current?.showModal(); }, [open]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={`Play video: ${label}`}>{children}</button>
      {open && (
        <dialog ref={ref} className="film-dialog" aria-label={label} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
          <button type="button" className="film-close" onClick={() => ref.current?.close()} aria-label="Close video"><X size={20} /></button>
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={label} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </dialog>
      )}
    </>
  );
}

export function Film({ id, src, title, note, className }: { id: string; src: string; title: string; note: string; className?: string }) {
  return (
    <figure className={cn("film", className)}>
      <VideoDialog id={id} label={title} className="film-frame group">
        <Image src={src} alt="" fill sizes="(max-width: 800px) 100vw, 60vw" className="object-cover" />
        <span className="film-play"><Play size={20} fill="currentColor" strokeWidth={0} /></span>
      </VideoDialog>
      <figcaption><strong>{title}</strong><span>{note}</span></figcaption>
    </figure>
  );
}
