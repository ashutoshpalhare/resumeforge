"use client";

import { ArrowDown, ArrowUp, Award, BriefcaseBusiness, ChevronRight, CircleUserRound, Code2, FileBadge2, FileText, Gauge, GraduationCap, GripVertical, LayoutList, PanelTop, Pencil, Plus, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { useState } from "react";
import { isEntrySection, outlineKeys, outlineLabel } from "@/lib/resume/studio-document";
import type { Resume } from "@/lib/resume/types";
import { IconButton, Popover } from "./controls";

const ICONS = { contact: CircleUserRound, summary: FileText, experience: BriefcaseBusiness, education: GraduationCap, skills: Code2, projects: PanelTop, certifications: FileBadge2, achievements: Award };
export type PanelName = "ats" | "optimize" | "backup";

export function WorkspaceSidebar({ resume, active, score, isOpen, onClose, onSelect, onAdd, onMove, onRename, onRemove, onEntries, openPanel }: {
  resume: Resume; active: string; score: number | null; isOpen: boolean; onClose: () => void; onSelect: (key: string) => void;
  onAdd: () => void; onMove: (from: string, to: string) => void; onRename: (key: string) => void; onRemove: (key: string) => void;
  onEntries: (key: string) => void; openPanel: (panel: PanelName) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const order = outlineKeys(resume);
  const options = ["contact", ...order];
  return <aside className={`outline-pane ${isOpen ? "drawer-open" : ""}`} aria-label="Resume outline">
    <div className="outline-scroll">
      <div className="outline-heading">
        <div className="panel-kicker"><LayoutList size={14} /> WORKSPACE <IconButton label="Close outline" className="drawer-close" onClick={onClose}><X size={18} /></IconButton></div>
        <div className="panel-title"><h2>Sections</h2><IconButton label="Add a section" className="outline-plus" onClick={onAdd}><Plus size={17} /></IconButton></div>
      </div>
      <nav className="outline-list" aria-label="Document sections">
        {options.map((key) => {
          const Icon = ICONS[key as keyof typeof ICONS] ?? FileText;
          const label = outlineLabel(resume, key);
          const index = order.indexOf(key);
          return <div key={key} className={`outline-row ${active === key ? "outline-active" : ""} ${over === key ? "drop-target" : ""}`} onDragOver={(e) => { if (index >= 0 && dragging && dragging !== key) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(key); } }} onDragLeave={() => { if (over === key) setOver(null); }} onDrop={(e) => { e.preventDefault(); if (dragging && index >= 0) onMove(dragging, key); setOver(null); setDragging(null); }}>
            <button className="outline-jump" type="button" aria-current={active === key ? "location" : undefined} onClick={() => onSelect(key)}><Icon size={16} /><span>{label}</span></button>
            {index >= 0 && <span className="section-handle" draggable onDragStart={(e) => { setDragging(key); e.dataTransfer.setData("text/plain", key); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDragging(null); setOver(null); }}>
              <Popover label={`Actions for ${label}`} className="icon-button section-grip" trigger={<GripVertical size={15} />}>
                {(close) => <><p className="menu-label">{label}</p>
                  <button className="menu-row" onClick={() => { close(); onRename(key); }}><Pencil size={15} /> Rename section</button>
                  {isEntrySection(key) && <button className="menu-row" onClick={() => { close(); onEntries(key); }}><LayoutList size={15} /> Manage entries</button>}
                  <button className="menu-row" disabled={index < 1} onClick={() => { onMove(key, order[index - 1]); close(); }}><ArrowUp size={15} /> Move up</button>
                  <button className="menu-row" disabled={index === order.length - 1} onClick={() => { onMove(key, order[index + 1]); close(); }}><ArrowDown size={15} /> Move down</button>
                  <div className="menu-divider" /><button className="menu-row danger-text" onClick={() => { close(); onRemove(key); }}><Trash2 size={15} /> Remove from resume</button>
                </>}
              </Popover>
            </span>}
          </div>;
        })}
      </nav>
      <button type="button" className="add-section" onClick={onAdd}><Plus size={16} /> Add section</button>
      <nav className="tools-nav" aria-label="Resume tools">
        <p className="panel-kicker">RESUME TOOLS</p>
        <button type="button" onClick={() => openPanel("ats")}><Gauge size={17} /><span>ATS Analysis</span>{score !== null ? <span className="ats-pill">{score}%</span> : <ChevronRight size={14} className="tool-trailing" />}</button>
        <button type="button" onClick={() => openPanel("optimize")}><Sparkles size={16} /><span>Optimize Resume</span><ChevronRight size={14} className="tool-trailing" /></button>
        <button type="button" onClick={() => openPanel("backup")}><FileBadge2 size={16} /><span>Import &amp; Backup</span><ChevronRight size={14} className="tool-trailing" /></button>
      </nav>
    </div>
    <div className="outline-footer"><span className="privacy-icon"><ShieldCheck size={16} /></span><span><strong>Local workspace</strong><small>Private on this device</small></span></div>
  </aside>;
}
