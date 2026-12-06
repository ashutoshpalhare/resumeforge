"use client";

import { Check, Layers3, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { RESUME_TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory } from "@/lib/resume/templates";
import type { TemplateId } from "@/lib/resume/types";
import { IconButton, Popover } from "./controls";

type Filter = TemplateCategory | "All";

export function TemplateLibrary({ active, markup, isOpen, choose, onClose }: { active: TemplateId; markup: string; isOpen: boolean; choose: (id: TemplateId) => void; onClose: () => void }) {
  const [filter, setFilter] = useState<Filter>("All");
  const displayed = filter === "All" ? RESUME_TEMPLATES : RESUME_TEMPLATES.filter((t) => t.category === filter);
  const quick: Filter[] = ["All", "ATS-Friendly", "Modern"];
  return <aside className={`library-pane ${isOpen ? "drawer-open" : ""}`} aria-label="Template library">
    <div className="library-heading">
      <div className="panel-kicker"><Layers3 size={14} /> DESIGN STUDIO <IconButton label="Close templates" className="drawer-close" onClick={onClose}><X size={18} /></IconButton></div>
      <div className="panel-title"><h2>Templates</h2><span className="count-badge">{RESUME_TEMPLATES.length}</span></div>
      <p>Give your resume a professional look.</p>
    </div>
    <div className="library-filters" role="group" aria-label="Template categories">
      {quick.map((category) => <button key={category} type="button" className="filter-pill" aria-pressed={filter === category} onClick={() => setFilter(category)}>{category}</button>)}
      <Popover label="All template categories" align="end" className={`icon-button filter-more ${!quick.includes(filter) ? "filter-on" : ""}`} trigger={<SlidersHorizontal size={15} />}>
        {(close) => <><p className="menu-label">Filter templates</p>{(["All", ...TEMPLATE_CATEGORIES] as Filter[]).map((category) => <button key={category} type="button" className="menu-row" aria-pressed={filter === category} onClick={() => { setFilter(category); close(); }}>{category}{filter === category && <Check size={15} className="menu-end" />}</button>)}</>}
      </Popover>
    </div>
    {!quick.includes(filter) && <p className="filter-caption">{filter} <span>·</span> {displayed.length} {displayed.length === 1 ? "template" : "templates"}</p>}
    <div className="gallery-scroll" tabIndex={0} aria-label="Browse templates">
      <div className="template-grid">
        {displayed.map((template) => <button key={template.id} type="button" className="template-card" title={template.description} aria-label={`${template.name} template, ${template.category}`} aria-pressed={active === template.id} onClick={() => choose(template.id)}>
          <span className="template-stage" aria-hidden="true">
            <span className="mini-slot"><span className={`resume-sheet mini-sheet resume-template-${template.id}`}><span className="resume-content" inert dangerouslySetInnerHTML={{ __html: markup }} /></span></span>
            {active === template.id && <span className="selected-template"><Check size={12} strokeWidth={2.8} /></span>}
          </span>
          <span className="template-caption"><strong>{template.name}</strong><small>{template.category}</small></span>
        </button>)}
      </div>
    </div>
    <div className="library-footer"><span className="library-footer-icon"><Layers3 size={15} /></span><span>Switch looks anytime.<br /><strong>Your content stays intact.</strong></span></div>
  </aside>;
}
