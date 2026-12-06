"use client";

import { ArrowDownToLine, ArrowRight, Check, ChevronRight, Clipboard, FileJson, FileText, Plus, ShieldCheck, Sparkles, Trash2, Upload } from "lucide-react";
import { useState, type ReactNode } from "react";
import { buildReport, type AtsReport } from "@/lib/resume/ats";
import { proposals, type RewriteProposal } from "@/lib/resume/rewrite";
import { SAMPLE_JD } from "@/lib/resume/sample";
import { blockKey, safeHref } from "@/lib/resume/document";
import { isEntrySection, outlineKeys, outlineLabel, SECTION_KEYS } from "@/lib/resume/studio-document";
import { useResume } from "@/lib/resume/store";
import type { Resume } from "@/lib/resume/types";
import { IconButton, Modal } from "./controls";

export function InputDialog({ title, description, label, initial, submit, onClose }: {
  title: string; description?: string; label: string; initial: string; submit: (value: string) => void; onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  return <Modal title={title} description={description} onClose={onClose}>
    <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) submit(value.trim()); }}>
      <label className="form-label">{label}<input className="studio-input" autoFocus value={value} maxLength={100} onChange={(e) => setValue(e.target.value)} /></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={!value.trim()}>Save changes</button></div>
    </form>
  </Modal>;
}

export function AddSectionDialog({ resume, add, onClose }: { resume: Resume; add: (key: string, title: string) => void; onClose: () => void }) {
  const active = outlineKeys(resume);
  const extras = resume.custom.map((entry) => blockKey("custom", entry.id)).filter((key) => !active.includes(key));
  const available = [...SECTION_KEYS.filter((key) => !active.includes(key)), ...extras];
  const [choice, setChoice] = useState(available[0] ?? "new-custom");
  const [title, setTitle] = useState("");
  return <Modal title="Add a section" description="Add a standard section, restore a removed one, or start with your own heading." onClose={onClose}>
    <form onSubmit={(e) => { e.preventDefault(); add(choice, title); }}>
      <label className="form-label">Section type<select className="studio-input" value={choice} onChange={(e) => setChoice(e.target.value)}>
        {available.map((key) => <option key={key} value={key}>{outlineLabel(resume, key)}</option>)}<option value="new-custom">Custom section</option>
      </select></label>
      {choice === "new-custom" && <label className="form-label">Section heading<input className="studio-input" value={title} maxLength={100} placeholder="e.g. Languages or Publications" onChange={(e) => setTitle(e.target.value)} /></label>}
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button"><Plus size={16} /> Add section</button></div>
    </form>
  </Modal>;
}

const ENTRY_TYPE = { experience: "role", education: "education entry", projects: "project", certifications: "certification" };
export function EntriesDialog({ resume, section, onAdd, onRemove, onFocus, onClose }: {
  resume: Resume; section: string; onAdd: () => void; onRemove: (id: string) => void; onFocus: (id: string) => void; onClose: () => void;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!isEntrySection(section)) return null;
  const type = ENTRY_TYPE[section];
  const entries = resume[section];
  return <Modal title={outlineLabel(resume, section)} description="Select an entry to edit it on the page, or add a new one." onClose={onClose}>
    <div className="entry-manager">
      {entries.map((entry) => {
        const name = ("role" in entry ? entry.role : "degree" in entry ? entry.degree : entry.name) || `Untitled ${type}`;
        return <div key={entry.id} className="entry-manager-row">
          {confirm === entry.id ? <><span>Remove this {type}?</span><button className="secondary-button" onClick={() => setConfirm(null)}>Cancel</button><button className="danger-button" onClick={() => { onRemove(entry.id); setConfirm(null); }}>Remove</button></> : <><button className="entry-open" onClick={() => onFocus(entry.id)}><span>{name}</span><ChevronRight size={16} /></button><IconButton label={`Remove ${name}`} className="danger-text" onClick={() => setConfirm(entry.id)}><Trash2 size={16} /></IconButton></>}
        </div>;
      })}
      {!entries.length && <p className="empty-state">No entries yet.</p>}
    </div>
    <div className="modal-actions"><button className="secondary-button" onClick={onClose}>Done</button><button className="primary-button" onClick={onAdd}><Plus size={16} /> Add {type}</button></div>
  </Modal>;
}

export function LinkDialog({ current, needsLabel, onSave, onClose }: { current: string; needsLabel: boolean; onSave: (href: string | null, label: string) => void; onClose: () => void }) {
  const [url, setUrl] = useState(current);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  return <Modal title={current ? "Edit link" : "Insert link"} description="Links stay clickable in PDF and preview." onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      const value = url.trim();
      const href = safeHref(value) || (!/^[a-z][\w+.-]*:/i.test(value) && value ? safeHref(`${value.includes("@") && !value.includes("/") ? "mailto:" : "https://"}${value}`) : null);
      if (!href) { setError("Enter a valid website, email address, or phone link."); return; }
      onSave(href, label.trim() || value);
    }}>
      <label className="form-label">Link address<input className="studio-input" autoFocus value={url} onChange={(e) => { setUrl(e.target.value); setError(""); }} placeholder="https://example.com" /></label>
      {needsLabel && <label className="form-label">Display text (optional)<input className="studio-input" value={label} onChange={(e) => setLabel(e.target.value)} /></label>}
      {error && <p className="danger-text" role="alert">{error}</p>}
      <div className="modal-actions">{current && <button type="button" className="secondary-button danger-text" onClick={() => onSave(null, "")}>Remove link</button>}<button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={!url.trim()}>Save link</button></div>
    </form>
  </Modal>;
}

export function AtsPanel({ report, onClose }: { report: AtsReport | null; onClose: () => void }) {
  const { resume, update } = useResume();
  return <Modal title="ATS Analysis" description="Compare the current resume with a target job description. This private, on-device estimate is not an official ATS result." onClose={onClose} wide>
    <div className="analysis-grid">
      <div>
        <label className="form-label">Target job description<textarea className="studio-input" rows={10} placeholder="Paste the job description here…" value={resume.jobDescription} maxLength={100_000} onChange={(e) => update((r) => ({ ...r, jobDescription: e.target.value }))} /></label>
        {!resume.jobDescription && <button className="secondary-button" onClick={() => update((r) => ({ ...r, jobDescription: SAMPLE_JD }))}>Use example job</button>}
      </div>
      <div className="ats-result">
        <div className="score-header">
          <div className="score-ring" style={{ background: `conic-gradient(var(--accent) ${report?.score ?? 0}%, #eae7f3 0)` }}><span>{report?.score ?? "—"}{report && <small>%</small>}</span></div>
          <div><strong>Resume match</strong><p>{report?.analysis.title || "Waiting for a job description"}</p></div>
        </div>
        {report?.breakdown.map((part) => <div key={part.label} className="score-part"><span>{part.label}</span><progress aria-label={part.label} max={part.max} value={part.score} /><small>{part.score}/{part.max}</small></div>)}
      </div>
    </div>
    {report && <>
      <h3 className="dialog-subheading">Keyword coverage</h3>
      {report.analysis.keywords.length ? <div className="keyword-list">{report.analysis.keywords.map((item) => <span className={`keyword keyword-${item.status}`} key={item.keyword}>{item.keyword}<small>{item.status} · {item.importance}</small></span>)}</div> : <p className="empty-state">No tracked keywords were identified in this job description.</p>}
      {report.suggestions.length > 0 && <><h3 className="dialog-subheading">Things to review</h3><ul className="suggestion-list">{report.suggestions.map((item) => <li key={item.text}>{item.text}</li>)}</ul></>}
    </>}
  </Modal>;
}

export function OptimizePanel({ onApply, onClose }: { onApply: (items: RewriteProposal[]) => void; onClose: () => void }) {
  const { resume, baseline, setBaseline } = useResume();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const items = proposals(resume).filter((proposal) => !dismissed.includes(`${proposal.id}:${proposal.before}`));
  const before = baseline && resume.jobDescription.trim() ? buildReport({ ...baseline, jobDescription: resume.jobDescription }).score : null;
  const after = resume.jobDescription.trim() ? buildReport(resume).score : null;
  return <Modal title="Optimize Resume" description="Review local wording suggestions based only on what you already wrote. No experience, metrics, or skills are added." onClose={onClose} wide>
    <div className="optimize-status"><span><ShieldCheck size={18} /> Review every change for accuracy.</span><button type="button" className="secondary-button" onClick={setBaseline}>{baseline ? "Update baseline" : "Save baseline"}</button></div>
    {baseline && <p className="baseline-score">ATS match: <strong>{before ?? "—"}</strong><ArrowRight size={15} /><strong>{after ?? "—"}</strong></p>}
    {items.length === 0 ? <p className="empty-state">No wording changes to suggest. Use ATS Analysis to check how your resume matches a specific role.</p> : <div className="rewrite-list">
      {items.map((item) => <article className="rewrite-card" key={`${item.id}:${item.before}`}><h3>{item.label}</h3><div className="rewrite-comparison"><div><small>BEFORE</small><p>{item.before}</p></div><div><small>SUGGESTION</small><p>{item.after}</p></div></div><div className="rewrite-actions"><button className="secondary-button" onClick={() => setDismissed((all) => [...all, `${item.id}:${item.before}`])}>Dismiss</button><button className="primary-button" onClick={() => onApply([item])}><Check size={15} /> Apply</button></div></article>)}
      {items.length > 1 && <div className="modal-actions"><button className="primary-button" onClick={() => onApply(items)}><Sparkles size={16} /> Apply all changes</button></div>}
    </div>}
  </Modal>;
}

export function BackupPanel({ onClose, onPdf, onText, onCopy, onJson, onWorkspace, onImport, importError, recovery, onRecovery, extra }: {
  onClose: () => void; onPdf: () => void; onText: () => void; onCopy: () => void; onJson: () => void; onWorkspace: () => void; onImport: () => void; importError?: string; recovery?: boolean; onRecovery: () => void; extra?: ReactNode;
}) {
  const actions = [
    [ArrowDownToLine, "Export PDF", "Print or save the paginated resume as a PDF.", onPdf], [FileText, "Download plain text", "A .txt copy for applications and forms.", onText],
    [Clipboard, "Copy plain text", "Copy the current resume to your clipboard.", onCopy], [FileJson, "Back up this resume", "All content, formatting, and page settings in JSON.", onJson],
    [FileJson, "Back up all resumes", "Download a JSON archive of this workspace.", onWorkspace], [Upload, "Import JSON backup", "Add resumes without replacing existing work.", onImport],
  ] as const;
  return <Modal title="Import & Backup" description="Your resumes stay on this device. Download a backup before clearing browser data or moving to another device." onClose={onClose} wide>
    <div className="backup-grid">{actions.map(([Icon, action, description, run]) => <button type="button" className="backup-action" key={action} onClick={run}><Icon size={18} /><span><strong>{action}</strong><small>{description}</small></span></button>)}</div>
    {importError && <p className="danger-text recovery-button" role="alert">{importError}</p>}
    {recovery && <button type="button" className="secondary-button recovery-button" onClick={onRecovery}><FileJson size={16} /> Download original recovery data</button>}
    {extra}
  </Modal>;
}
