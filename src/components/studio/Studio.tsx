"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { ArrowDownToLine, ArrowUpRight, ChevronDown, CircleAlert, Clipboard, CloudCheck, Copy, Eye, FileJson, FilePenLine, FilePlus2, FileText, LayoutList, Link2, Maximize, Minus, PanelRight, Pencil, Plus, RotateCcw, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { activeSection, focusDocument, resumeExtensions } from "@/components/resume/extensions";
import { documentMarkup, installPrintPages, PAGE_SPECS, paginateResume } from "@/components/resume/pagination";
import { buildReport } from "@/lib/resume/ats";
import { blockKey, ensureDocument, sectionLabel } from "@/lib/resume/document";
import { toPlainText } from "@/lib/resume/format";
import { applyProposal, type RewriteProposal } from "@/lib/resume/rewrite";
import { createSampleResume } from "@/lib/resume/sample";
import { importCandidates, ResumeProvider, useResume } from "@/lib/resume/store";
import { addEntry, buildStudioDocument, createSection, isEntrySection, outlineKeys, outlineLabel, paragraph, projectStudioDocument, removeEntry, withOutline } from "@/lib/resume/studio-document";
import { getTemplate } from "@/lib/resume/templates";
import type { Resume, ResumePageSize, RichDocumentNode, SectionKey } from "@/lib/resume/types";
import { IconButton, Modal, Popover, SelectControl } from "./controls";
import { AddSectionDialog, AtsPanel, BackupPanel, EntriesDialog, InputDialog, LinkDialog, OptimizePanel } from "./Panels";
import { TemplateLibrary } from "./TemplateLibrary";
import { Toolbar } from "./Toolbar";
import { TransferPanel } from "./TransferPanel";
import { WorkspaceSidebar, type PanelName } from "./WorkspaceSidebar";

type Dialog = { type: PanelName | "add" | "rename" | "delete" | "reset" | "link" | "rename-section" | "entries"; key?: string };
type Notice = { text: string; error?: boolean; undo?: () => void };
const defaultMarkup = createSampleResume();

function download(name: string, contents: string, mime: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mime }));
  const link = document.createElement("a");
  link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function entryField(section: string) { return section === "education" ? "degree" : section === "experience" ? "role" : "name"; }

export function ResumeForge({ serverTransfer = false }: { serverTransfer?: boolean } = {}) {
  return <ResumeProvider><Studio serverTransfer={serverTransfer} /></ResumeProvider>;
}

function Studio({ serverTransfer }: { serverTransfer: boolean }) {
  const workspace = useResume();
  const { resume, update, ready, status } = workspace;
  const [selection, setSelection] = useState({ id: "", key: "summary" });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [importError, setImportError] = useState("");
  const [drawer, setDrawer] = useState<"outline" | "templates" | null>(null);
  const [preview, setPreview] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(900);
  const [pages, setPages] = useState<string[]>([]);
  const [pageIndex, setPageIndex] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [session, setSession] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const openDialog = (type: Dialog["type"], key?: string) => { setDrawer(null); setImportError(""); setDialog({ type, key }); };
  const closeDialog = () => setDialog(null);

  const pageSize = resume.document?.pageSize ?? "letter";
  const spec = PAGE_SPECS[pageSize];
  const active = selection.id === resume.id ? selection.key : "summary";
  const report = useMemo(() => resume.jobDescription.trim() ? buildReport(resume) : null, [resume]);
  const words = useMemo(() => toPlainText(resume).match(/\S+/g)?.length ?? 0, [resume]);
  const fit = Math.min(.84, Math.max(.27, (canvasWidth - (canvasWidth >= 735 ? 84 : canvasWidth >= 560 ? 52 : 24)) / spec.width));
  const scale = zoom ?? fit;
  const flow = canvasWidth < 540 && zoom === null && !preview;
  const paperStyle = { "--page-w": `${spec.width}px`, "--page-h": `${spec.height}px`, "--paper-scale": scale } as CSSProperties;

  const editor = useEditor({
    immediatelyRender: false, shouldRerenderOnTransaction: false,
    enableCoreExtensions: { clipboardTextSerializer: false },
    extensions: resumeExtensions, content: buildStudioDocument(resume),
    editorProps: { attributes: { class: "resume-content resume-editor", "aria-label": "Resume document editor", role: "textbox", "aria-multiline": "true", spellcheck: "true" } },
    onUpdate: ({ editor }) => update((active) => active.id === resume.id && ready ? projectStudioDocument(active, editor.getJSON()) : active),
    onSelectionUpdate: ({ editor }) => setSelection({ id: resume.id, key: activeSection(editor) }),
  }, [resume.id, ready, session]);

  const thumb = useMemo(() => editor ? documentMarkup(editor.schema, editor.schema.nodeFromJSON(buildStudioDocument(defaultMarkup))) : "", [editor]);
  const printNow = useCallback((instance: Editor) => {
    const next = paginateResume(instance.schema, instance.state.doc, resume.template, pageSize);
    installPrintPages(next, resume.template, pageSize);
    return next;
  }, [resume.template, pageSize]);

  const blocks = resume.document?.blocks;
  useEffect(() => {
    if (!editor || !ready) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void document.fonts.ready.then(() => { if (active && !editor.isDestroyed) setPages(printNow(editor)); });
    }, preview ? 0 : 120);
    const beforePrint = () => { if (active && !editor.isDestroyed) printNow(editor); };
    window.addEventListener("beforeprint", beforePrint);
    return () => { active = false; clearTimeout(timer); window.removeEventListener("beforeprint", beforePrint); };
  }, [editor, blocks, ready, printNow, preview]);

  useEffect(() => {
    if (!scroll.current) return;
    const observer = new ResizeObserver(([entry]) => setCanvasWidth(entry.contentRect.width));
    observer.observe(scroll.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.undo ? 10000 : 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!drawer) return;
    const trigger = document.activeElement;
    const panel = document.querySelector<HTMLElement>(drawer === "outline" ? ".outline-pane" : ".library-pane");
    panel?.querySelector<HTMLElement>(".drawer-close")?.focus();
    const key = (event: KeyboardEvent) => {
      if (document.querySelector(".studio-popover")) return;
      if (event.key === "Escape") { setDrawer(null); return; }
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')).filter((node) => node.getClientRects().length);
      const first = items[0]; const last = items.at(-1);
      if (!first || !last) return;
      if (!panel.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault(); (event.shiftKey ? last : first).focus();
      }
    };
    const resize = () => { if (window.innerWidth > (drawer === "outline" ? 739 : 1079)) setDrawer(null); };
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resize);
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, [drawer]);

  function navigate(key: string, mode: "group" | "field" = "group") {
    setDrawer(null);
    setPreview(false);
    if (mode === "group") setSelection({ id: resume.id, key });
    if (editor) requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      focusDocument(editor, key, mode);
      const attr = mode === "group" ? "data-group-key" : "data-field-key";
      editor.view.dom.querySelector<HTMLElement>(`[${attr}="${CSS.escape(key)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }

  function changeDocument(next: Resume) {
    if (!editor) return;
    const before = editor.state.doc;
    const proposed = editor.schema.nodeFromJSON(buildStudioDocument(next));
    if (before.eq(proposed)) return;
    editor.view.dispatch(closeHistory(editor.state.tr.replaceWith(0, before.content.size, proposed.content)));
  }

  function selectResume(run: () => void) {
    run(); setPreview(false); setPageIndex(1); scroll.current?.scrollTo({ top: 0, left: 0 });
  }
  function togglePreview() {
    if (!editor) return;
    if (!preview) setPages(printNow(editor));
    setPreview(!preview); setPageIndex(1); scroll.current?.scrollTo({ top: 0, left: 0 });
  }
  function moveSection(from: string, to: string) {
    if (from === to) return;
    const order = outlineKeys(resume);
    const index = order.indexOf(from);
    const target = order.indexOf(to);
    if (index < 0 || target < 0) return;
    order.splice(index, 1); order.splice(target, 0, from);
    changeDocument(withOutline(resume, order));
    setSelection({ id: resume.id, key: from });
  }
  function renameSection(key: string, name: string) {
    const document = ensureDocument(resume);
    const field = key.startsWith("custom/") ? `${key}/title` : blockKey("heading", key);
    const old = document.blocks[field]?.content?.[0];
    const p: RichDocumentNode = { ...paragraph(name, old?.content?.find((node) => node.type === "text")?.marks), ...(old?.attrs ? { attrs: old.attrs } : {}) };
    changeDocument({ ...resume, document: { ...document, blocks: { ...document.blocks, [field]: { type: "doc", content: [p] } } } });
    closeDialog(); navigate(key);
  }
  function handleApply(items: RewriteProposal[]) {
    if (!workspace.baseline) workspace.setBaseline();
    changeDocument(items.reduce(applyProposal, resume));
    setNotice({ text: `${items.length === 1 ? "Wording change" : `${items.length} wording changes`} applied.` });
  }
  const base = (resume.personal.fullName || resume.name || "Resume").trim().replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "") || "Resume";
  function exportText() { download(`${base}.txt`, toPlainText(resume), "text/plain;charset=utf-8"); setNotice({ text: "Plain-text resume downloaded." }); }
  function exportJson() { download(`${base}.json`, JSON.stringify(resume, null, 2), "application/json"); setNotice({ text: "Resume backup downloaded." }); }
  async function copyText() {
    try { await navigator.clipboard.writeText(toPlainText(resume)); setNotice({ text: "Resume copied as plain text." }); }
    catch { setNotice({ text: "Clipboard unavailable. Download the text file instead.", error: true }); }
  }
  async function exportPdf() {
    if (!editor || exporting) return;
    setExporting(true);
    try {
      await document.fonts.ready;
      if (editor.isDestroyed) return;
      setPages(printNow(editor));
      const title = document.title;
      document.title = `${base}-Resume`;
      try { window.print(); } finally { setTimeout(() => { document.title = title; }, 500); }
    } catch { setNotice({ text: "Unable to print. Open Preview and try again.", error: true }); }
    finally { setExporting(false); }
  }
  async function handleImport(file?: File) {
    if (!file) return;
    try {
      if (file.size > 12_000_000) throw new Error("File too large");
      const resumes = importCandidates(JSON.parse(await file.text()));
      if (!resumes.length) throw new Error("Invalid backup");
      selectResume(() => workspace.importResumes(resumes)); closeDialog();
      setNotice({ text: resumes.length === 1 ? "Resume imported as a new version." : `${resumes.length} resumes imported.` });
    } catch {
      const text = "Couldn’t import this file. Choose a valid ResumeForge JSON backup under 12 MB.";
      if (dialog?.type === "backup") setImportError(text);
      else setNotice({ text, error: true });
    }
    finally { if (upload.current) upload.current.value = ""; }
  }
  function confirmDestructive(type: "reset" | "delete") {
    const original = structuredClone(resume);
    selectResume(type === "reset" ? workspace.reset : workspace.remove);
    setSession((n) => n + 1); closeDialog();
    setNotice({ text: type === "reset" ? "Resume content reset." : "Resume deleted.", undo: () => { workspace.restore(original); setSession((n) => n + 1); setNotice({ text: "Resume restored." }); } });
  }
  const visiblePage = Math.min(pageIndex, Math.max(1, pages.length));
  const warning = status === "conflict" ? "Another tab changed your workspace. Download a backup before reloading." : status === "unavailable" ? "Autosave is unavailable. Download a backup to keep your edits." : status === "recovered" ? "Some older data couldn’t be read. Its original backup is available." : "";

  return <div className="studio-app">
    <a className="skip-link" href="#resume-workspace">Skip to resume editor</a>
    <header className="app-header">
      <div className="header-start">
        <IconButton label="Open section outline" aria-expanded={drawer === "outline"} className="mobile-outline" onClick={() => setDrawer(drawer === "outline" ? null : "outline")}><LayoutList size={20} /></IconButton>
        <div className="brand"><span className="brand-mark"><FilePenLine size={21} strokeWidth={2.05} /></span><span className="brand-name">Resume<span>Forge</span></span></div>
        <div className="header-divider" />
        <Popover label="Manage resumes" className="doc-switch" trigger={<><FileText size={16} className="doc-switch-icon" /><span>{resume.name || "Untitled resume"}</span><ChevronDown size={14} /></>}>
          {(close) => <><p className="menu-label">Your resumes</p><div className="version-list">{workspace.resumes.map((item) => <button key={item.id} className="menu-row" aria-pressed={item.id === resume.id} onClick={() => { selectResume(() => workspace.select(item.id)); close(); }}><FileText size={15} /><span>{item.name || "Untitled resume"}</span></button>)}</div><div className="menu-divider" />
            <button className="menu-row" onClick={() => { selectResume(() => workspace.create()); close(); }}><FilePlus2 size={16} /> New blank resume</button>
            <button className="menu-row" onClick={() => { selectResume(() => workspace.create(true)); close(); }}><ArrowUpRight size={16} /> Start from sample</button>
            <button className="menu-row" onClick={() => { selectResume(workspace.duplicate); close(); setNotice({ text: "Resume duplicated." }); }}><Copy size={16} /> Duplicate resume</button>
            <button className="menu-row" onClick={() => { close(); openDialog("rename"); }}><Pencil size={15} /> Rename resume</button>
            <div className="menu-divider" /><button className="menu-row" onClick={() => { close(); openDialog("reset"); }}><RotateCcw size={15} /> Reset content</button>
            <button className="menu-row danger-text" onClick={() => { close(); openDialog("delete"); }}><Trash2 size={15} /> Delete resume</button>
          </>}
        </Popover>
        <div className={`save-indicator ${warning ? "save-warning" : ""}`} role="status" title={warning || "Saved in this browser"}>{warning ? <CircleAlert size={15} /> : <CloudCheck size={16} />}<span>{status === "loading" ? "Opening…" : warning ? "Check autosave" : "Autosaved"}</span></div>
      </div>
      <div className="header-actions">
        <IconButton label="Open template library" aria-expanded={drawer === "templates"} className="mobile-templates" onClick={() => setDrawer(drawer === "templates" ? null : "templates")}><PanelRight size={19} /></IconButton>
        <button type="button" className="secondary-button preview-toggle" aria-pressed={preview} aria-label={preview ? "Back to editing" : "Print preview"} onClick={togglePreview} disabled={!editor}>{preview ? <Pencil size={16} /> : <Eye size={17} />}<span>{preview ? "Back to editing" : "Preview"}</span></button>
        <div className="export-split"><button type="button" className="primary-button export-button" disabled={!editor || exporting} onClick={() => void exportPdf()}><ArrowDownToLine size={16} /><span>{exporting ? "Preparing…" : "Export PDF"}</span></button>
          <Popover label="More export options" align="end" className="export-more" trigger={<ChevronDown size={14} />}>
            {(close) => <><p className="menu-label">Export & import</p>
              <button className="menu-row" onClick={() => { exportText(); close(); }}><FileText size={16} /> Download plain text</button>
              <button className="menu-row" onClick={() => { void copyText(); close(); }}><Clipboard size={16} /> Copy plain text</button>
              <button className="menu-row" onClick={() => { exportJson(); close(); }}><FileJson size={16} /> Download JSON</button>
              <button className="menu-row" onClick={() => { upload.current?.click(); close(); }}><Upload size={16} /> Import JSON</button>
              <div className="menu-divider" /><button className="menu-row" onClick={() => { close(); openDialog("backup"); }}><ShieldCheck size={16} /> Backups and privacy</button>
            </>}
          </Popover>
        </div>
      </div>
    </header>
    {warning && <div className="storage-banner" role="alert"><CircleAlert size={16} />{warning}<button type="button" onClick={() => openDialog("backup")}>Open backups</button></div>}
    <div className="workspace-grid">
      <WorkspaceSidebar resume={resume} active={active} score={report?.score ?? null} isOpen={drawer === "outline"} onClose={() => setDrawer(null)} onSelect={navigate} onAdd={() => openDialog("add")} onMove={moveSection} onRename={(key) => openDialog("rename-section", key)} onEntries={(key) => openDialog("entries", key)} openPanel={openDialog} onRemove={(key) => {
        changeDocument(withOutline(resume, outlineKeys(resume).filter((section) => section !== key)));
        setSelection({ id: resume.id, key: "contact" }); setNotice({ text: "Section removed. Restore it from Add section or use Undo." });
      }} />
      <main className="document-area" id="resume-workspace" tabIndex={-1}>
        {preview ? <div className="preview-toolbar"><Eye size={18} /><strong>Print preview</strong><span>Matches your PDF export</span></div> : <Toolbar editor={editor} openLink={() => openDialog("link")} />}
        <div className="desk" ref={scroll} onScroll={(e) => { if (preview) setPageIndex(Math.max(1, Math.floor(e.currentTarget.scrollTop / (spec.height * scale + 24)) + 1)); }}>
          <div className="canvas-meta"><div className="canvas-name"><span className="canvas-type-icon"><FileText size={17} /></span><div><h1>{preview ? "Resume preview" : "Document editor"}</h1><p>{preview ? `${getTemplate(resume.template).name} template · ${spec.dimensions}` : "Click anywhere on the page to edit."}</p></div></div>
            <SelectControl label="Page size" className="page-size" value={pageSize} onChange={(value) => update((r) => ({ ...r, document: { ...ensureDocument(r), pageSize: value as ResumePageSize } }))}><option value="letter">US Letter</option><option value="a4">A4</option></SelectControl>
          </div>
          <div className="paper-stage" style={paperStyle}>
            <div hidden={preview} className="editable-page" data-flow={flow}>
              <article className={`resume-sheet resume-template-${resume.template}`} aria-label="Editable resume page"><EditorContent editor={ready ? editor : null} />{!ready && <div className="page-loading">Opening your resume…</div>}</article>
            </div>
            {preview && <div className="page-stack" aria-label="Paginated resume preview">{pages.map((html, index) => <article key={index} className={`resume-sheet resume-template-${resume.template}`} aria-label={`Page ${index + 1}`}><div className="resume-content" dangerouslySetInnerHTML={{ __html: html }} /></article>)}</div>}
          </div>
        </div>
        <footer className="canvas-status"><div><span className="page-status"><FileText size={14} />{preview ? `Page ${visiblePage} of ${Math.max(1, pages.length)}` : `${Math.max(1, pages.length)} ${pages.length > 1 ? "pages" : "page"}`}</span><span className="status-dot" /><span>{words} words</span></div>
          <div className="zoom-controls" role="group" aria-label="Document zoom"><IconButton label="Zoom out" disabled={scale <= .27 && zoom !== null} onClick={() => setZoom(Math.max(.27, (flow ? fit : scale) - .1))}><Minus size={15} /></IconButton><span className="zoom-value">{flow ? "Fit" : `${Math.round(scale * 100)}%`}</span><IconButton label="Zoom in" disabled={scale >= 1.5} onClick={() => setZoom(Math.min(1.5, (flow ? Math.max(.62, fit) : scale) + .1))}><Plus size={15} /></IconButton><span className="tool-divider" /><IconButton label="Fit page width" onClick={() => setZoom(null)}><Maximize size={15} /></IconButton></div>
        </footer>
      </main>
      <TemplateLibrary active={resume.template} markup={thumb} isOpen={drawer === "templates"} choose={(id) => { update((r) => r.template === id ? r : { ...r, template: id }); setDrawer(null); }} onClose={() => setDrawer(null)} />
      {drawer && <button type="button" className="drawer-overlay" aria-label="Close sidebar" onClick={() => setDrawer(null)} />}
    </div>
    <input ref={upload} type="file" accept="application/json,.json" hidden aria-label="Import resume JSON" onChange={(e) => void handleImport(e.target.files?.[0])} />
    {dialog?.type === "add" && <AddSectionDialog resume={resume} onClose={closeDialog} add={(key, title) => { const next = createSection(resume, key, title); changeDocument(next.resume); closeDialog(); navigate(next.key); }} />}
    {dialog?.type === "rename" && <InputDialog title="Rename resume" label="Resume name" initial={resume.name} onClose={closeDialog} submit={(value) => { update((r) => ({ ...r, name: value })); closeDialog(); }} />}
    {dialog?.type === "rename-section" && dialog.key && <InputDialog title="Rename section" label="Section heading" initial={dialog.key.startsWith("custom/") ? outlineLabel(resume, dialog.key) : sectionLabel(resume, dialog.key as SectionKey)} onClose={closeDialog} submit={(value) => renameSection(dialog.key!, value)} />}
    {dialog?.type === "entries" && dialog.key && <EntriesDialog section={dialog.key} resume={resume} onClose={closeDialog} onAdd={() => {
      const key = dialog.key!;
      const next = addEntry(resume, key); changeDocument(next); closeDialog();
      if (isEntrySection(key)) { const item = next[key].at(-1); if (item) navigate(blockKey(key, item.id, entryField(key)), "field"); }
    }} onRemove={(id) => changeDocument(removeEntry(resume, dialog.key!, id))} onFocus={(id) => { closeDialog(); navigate(blockKey(dialog.key!, id, entryField(dialog.key!)), "field"); }} />}
    {dialog?.type === "link" && editor && <LinkDialog current={editor.getAttributes("link").href ?? ""} needsLabel={editor.state.selection.empty && !editor.isActive("link")} onClose={closeDialog} onSave={(href, label) => {
      const selection = editor.state.selection; const alreadyLinked = editor.isActive("link");
      if (!href) editor.chain().extendMarkRange("link").unsetLink().run();
      else if (selection.empty && !alreadyLinked) editor.commands.insertContent({ type: "text", text: label, marks: [{ type: "link", attrs: { href } }] });
      else editor.chain().extendMarkRange("link").setLink({ href }).run();
      closeDialog(); requestAnimationFrame(() => { if (!editor.isDestroyed) editor.view.focus(); });
    }} />}
    {dialog?.type === "ats" && <AtsPanel report={report} onClose={closeDialog} />}
    {dialog?.type === "optimize" && <OptimizePanel onApply={handleApply} onClose={closeDialog} />}
    {dialog?.type === "backup" && <BackupPanel onClose={closeDialog} onPdf={() => void exportPdf()} onText={exportText} onCopy={() => void copyText()} onJson={exportJson} onWorkspace={() => download("ResumeForge-workspace.json", JSON.stringify({ resumes: workspace.resumes, activeId: workspace.activeId, baselines: workspace.baselines }, null, 2), "application/json")} onImport={() => { setImportError(""); upload.current?.click(); }} importError={importError} recovery={!!workspace.recovery()} onRecovery={() => { const raw = workspace.recovery(); if (raw) download("ResumeForge-recovery.json", raw, "application/json"); }} extra={serverTransfer ? <TransferPanel resume={resume} onImport={(item) => { selectResume(() => workspace.importResumes([item])); closeDialog(); setNotice({ text: "Resume restored as a new version." }); }} /> : undefined} />}
    {(dialog?.type === "delete" || dialog?.type === "reset") && <Modal title={dialog.type === "delete" ? "Delete this resume?" : "Reset resume content?"} description={dialog.type === "delete" ? `“${resume.name}” will be removed from this browser.` : "Resume text, section order, formatting, and the target job description will be cleared. Your template and page size will stay the same."} onClose={closeDialog}><div className="modal-actions"><button className="secondary-button" onClick={closeDialog}>Cancel</button><button className="danger-button" onClick={() => confirmDestructive(dialog.type as "reset" | "delete")}>{dialog.type === "delete" ? "Delete resume" : "Reset content"}</button></div></Modal>}
    {notice && <div className={`studio-toast ${notice.error ? "toast-error" : ""}`} role={notice.error ? "alert" : "status"}>{notice.error ? <CircleAlert size={18} /> : <CloudCheck size={18} />}<span>{notice.text}</span>{notice.undo && <button type="button" className="toast-undo" onClick={notice.undo}>Undo</button>}<IconButton label="Dismiss message" onClick={() => setNotice(null)}><X size={15} /></IconButton></div>}
  </div>;
}
