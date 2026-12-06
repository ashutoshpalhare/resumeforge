"use client";

import { ChevronDown, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" title={label} aria-label={label} className={`icon-button ${className}`} {...props}>{children}</button>;
}

export function Popover({ label, trigger, children, className = "", align = "start", disabled = false }: {
  label: string; trigger: ReactNode; children: (close: () => void) => ReactNode; className?: string; align?: "start" | "end"; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const box = triggerRef.current?.getBoundingClientRect();
      const menu = panel.current?.getBoundingClientRect();
      if (!box || !menu) return;
      const left = align === "end" ? box.right - menu.width : box.left;
      const top = box.bottom + menu.height + 14 < window.innerHeight ? box.bottom + 7 : Math.max(8, box.top - menu.height - 7);
      setPosition({ top, left: Math.max(8, Math.min(window.innerWidth - menu.width - 8, left)) });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => { window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [align, open]);
  useEffect(() => {
    if (!open) return;
    const pointer = (e: PointerEvent) => {
      if (e.target instanceof Node && !panel.current?.contains(e.target) && !triggerRef.current?.contains(e.target)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setOpen(false); triggerRef.current?.focus(); }
    };
    document.addEventListener("pointerdown", pointer);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", pointer); document.removeEventListener("keydown", key); };
  }, [open]);
  return <>
    <button type="button" ref={triggerRef} className={className} title={label} aria-label={label} aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined} disabled={disabled} onClick={(e) => {
      setOpen(!open);
      if (!open && e.detail === 0) requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("button,select,input,[tabindex='0']")?.focus());
    }}>{trigger}</button>
    {open && createPortal(<div ref={panel} id={id} role="dialog" aria-label={label} className="studio-popover" style={position}>{children(() => setOpen(false))}</div>, document.body)}
  </>;
}

export function Modal({ title, description, onClose, children, wide = false }: {
  title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const info = useId();
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby={heading} aria-describedby={description ? info : undefined} className={`studio-modal ${wide ? "modal-wide" : ""}`} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) { const rect = e.currentTarget.getBoundingClientRect(); if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose(); } }}>
    <div className="modal-head"><div><h2 id={heading}>{title}</h2>{description && <p id={info}>{description}</p>}</div><IconButton label="Close dialog" onClick={onClose}><X size={19} /></IconButton></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}

export function SelectControl({ label, value, onChange, children, className = "", disabled = false }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode; className?: string; disabled?: boolean;
}) {
  return <span className={`select-control ${className}`}><select aria-label={label} title={label} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>{children}</select><ChevronDown size={13} aria-hidden="true" /></span>;
}
