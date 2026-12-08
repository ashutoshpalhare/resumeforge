import { useEffect, useMemo, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Italic,
  List,
  ListOrdered,
  Plus,
  Redo2,
  Strikethrough,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import type { Editor } from "@tiptap/react";
import { Button } from "@/components/ui/button";
import {
  addBlankCustomSection,
  blockKey,
  moveCustomSection,
  moveSection,
  removeCustomSection,
  sectionLabel,
  setDocumentText,
  setPageSize,
  setResumeTemplate,
  setSectionVisible,
} from "@/lib/resume/document";
import { RESUME_TEMPLATES, TEMPLATE_CATEGORIES, templateFor } from "@/lib/resume/templates";
import type { ResumePageSize, SectionKey, TemplateCategory } from "@/lib/resume/types";
import { useResume } from "@/lib/resume/store";
import { cn } from "@/lib/utils";
import { ResumeDocument } from "./ResumeDocument";

const FONT_FAMILIES = [
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Georgia", value: 'Georgia, "Times New Roman", serif' },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: '"Trebuchet MS", sans-serif' },
  { label: "Courier New", value: '"Courier New", monospace' },
];
const FONT_SIZES = ["8pt", "9pt", "10pt", "11pt", "12pt", "14pt", "16pt", "18pt", "24pt"];
const TEXT_COLORS = [
  { label: "Ink", value: "var(--resume-ink)" },
  { label: "Accent", value: "var(--resume-accent)" },
  { label: "Muted", value: "var(--resume-muted)" },
  { label: "Blue", value: "var(--resume-blue)" },
  { label: "Green", value: "var(--resume-green)" },
];
const LINE_HEIGHTS = ["1", "1.15", "1.3", "1.5", "1.75", "2"];
const PARAGRAPH_SPACING = ["0pt", "2pt", "4pt", "6pt", "8pt"];

function normalizedDate(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || /^present$/i.test(trimmed) || /^\d{4}-\d{2}$/.test(trimmed)) return /^present$/i.test(trimmed) ? "Present" : trimmed;
  const numeric = /^(0?[1-9]|1[0-2])[/\-](\d{4})$/.exec(trimmed);
  if (numeric?.[1] && numeric[2]) return `${numeric[2]}-${numeric[1].padStart(2, "0")}`;
  const written = /^([a-z]+)[,\s]+(\d{4})$/i.exec(trimmed);
  if (!written?.[1] || !written[2]) return trimmed;
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const monthIndex = months.findIndex((month) => month.startsWith(written[1]!.toLowerCase()));
  return monthIndex < 0 ? trimmed : `${written[2]}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function isDateBlock(key: string): boolean {
  const segments = key.split("/").map((segment) => {
    try { return decodeURIComponent(segment); } catch { return segment; }
  });
  return (segments[0] === "experience" || segments[0] === "education") && ["start", "end"].includes(segments[2] ?? "")
    || segments[0] === "certifications" && segments[2] === "date";
}

function InlineToolbarButton({
  label,
  editor,
  active,
  children,
  onClick,
}: {
  label: string;
  editor: Editor | null;
  active?: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="icon"
      variant={active ? "secondary" : "ghost"}
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={!editor}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function EditorToolbar({ editor }: { editor: Editor | null }) {
  const updateParagraph = (attributes: Record<string, string>) => {
    if (!editor) return;
    const nodeType = editor.isActive("heading") ? "heading" : "paragraph";
    editor.chain().focus().updateAttributes(nodeType, attributes).run();
  };

  return (
    <div className="document-controls border-b bg-surface px-2 py-2 print:hidden">
      <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Document formatting">
        <InlineToolbarButton label="Undo" editor={editor} onClick={() => editor?.chain().focus().undo().run()}><Undo2 /></InlineToolbarButton>
        <InlineToolbarButton label="Redo" editor={editor} onClick={() => editor?.chain().focus().redo().run()}><Redo2 /></InlineToolbarButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <InlineToolbarButton label="Bold" editor={editor} active={editor?.isActive("bold")} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold /></InlineToolbarButton>
        <InlineToolbarButton label="Italic" editor={editor} active={editor?.isActive("italic")} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic /></InlineToolbarButton>
        <InlineToolbarButton label="Underline" editor={editor} active={editor?.isActive("underline")} onClick={() => editor?.chain().focus().toggleUnderline().run()}><UnderlineIcon /></InlineToolbarButton>
        <InlineToolbarButton label="Strikethrough" editor={editor} active={editor?.isActive("strike")} onClick={() => editor?.chain().focus().toggleStrike().run()}><Strikethrough /></InlineToolbarButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <label className="sr-only" htmlFor="resume-font-family">Font family</label>
        <select id="resume-font-family" className="h-8 max-w-32 rounded-md border bg-background px-2 text-xs" disabled={!editor} defaultValue="" onChange={(event) => event.target.value && editor?.chain().focus().setFontFamily(event.target.value).run()}>
          <option value="" disabled>Font</option>
          {FONT_FAMILIES.map((font) => <option value={font.value} key={font.value}>{font.label}</option>)}
        </select>
        <label className="sr-only" htmlFor="resume-font-size">Font size</label>
        <select id="resume-font-size" className="h-8 w-16 rounded-md border bg-background px-2 text-xs" disabled={!editor} defaultValue="" onChange={(event) => event.target.value && editor?.chain().focus().setMark("textStyle", { fontSize: event.target.value }).run()}>
          <option value="" disabled>Size</option>
          {FONT_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
        <label className="sr-only" htmlFor="resume-text-color">Text color</label>
        <select id="resume-text-color" className="h-8 max-w-24 rounded-md border bg-background px-2 text-xs" disabled={!editor} defaultValue="" onChange={(event) => event.target.value && editor?.chain().focus().setColor(event.target.value).run()}>
          <option value="" disabled>Color</option>
          {TEXT_COLORS.map((color) => <option key={color.value} value={color.value}>{color.label}</option>)}
        </select>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <InlineToolbarButton label="Align left" editor={editor} active={editor?.isActive({ textAlign: "left" })} onClick={() => editor?.chain().focus().setTextAlign("left").run()}><AlignLeft /></InlineToolbarButton>
        <InlineToolbarButton label="Align center" editor={editor} active={editor?.isActive({ textAlign: "center" })} onClick={() => editor?.chain().focus().setTextAlign("center").run()}><AlignCenter /></InlineToolbarButton>
        <InlineToolbarButton label="Align right" editor={editor} active={editor?.isActive({ textAlign: "right" })} onClick={() => editor?.chain().focus().setTextAlign("right").run()}><AlignRight /></InlineToolbarButton>
        <InlineToolbarButton label="Justify" editor={editor} active={editor?.isActive({ textAlign: "justify" })} onClick={() => editor?.chain().focus().setTextAlign("justify").run()}><AlignJustify /></InlineToolbarButton>
        <InlineToolbarButton label="Bulleted list" editor={editor} active={editor?.isActive("bulletList")} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List /></InlineToolbarButton>
        <InlineToolbarButton label="Numbered list" editor={editor} active={editor?.isActive("orderedList")} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered /></InlineToolbarButton>
        <label className="sr-only" htmlFor="resume-line-spacing">Line spacing</label>
        <select id="resume-line-spacing" className="h-8 w-20 rounded-md border bg-background px-2 text-xs" disabled={!editor} defaultValue="" onChange={(event) => event.target.value && updateParagraph({ lineHeight: event.target.value })}>
          <option value="" disabled>Line</option>
          {LINE_HEIGHTS.map((height) => <option key={height} value={height}>{height}×</option>)}
        </select>
        <label className="sr-only" htmlFor="resume-paragraph-spacing">Paragraph spacing</label>
        <select id="resume-paragraph-spacing" className="h-8 w-20 rounded-md border bg-background px-2 text-xs" disabled={!editor} defaultValue="" onChange={(event) => event.target.value && updateParagraph({ paragraphSpacing: event.target.value })}>
          <option value="" disabled>Space</option>
          {PARAGRAPH_SPACING.map((spacing) => <option key={spacing} value={spacing}>{spacing}</option>)}
        </select>
      </div>
    </div>
  );
}

function TemplateGallery({
  category,
  setCategory,
  onSelect,
  selected,
  name,
  title,
}: {
  category: TemplateCategory | "All";
  setCategory: (category: TemplateCategory | "All") => void;
  onSelect: (id: (typeof RESUME_TEMPLATES)[number]["id"]) => void;
  selected: (typeof RESUME_TEMPLATES)[number]["id"];
  name: string;
  title: string;
}) {
  const visible = category === "All" ? RESUME_TEMPLATES : RESUME_TEMPLATES.filter((template) => template.category === category);
  return (
    <section className="document-controls border-b bg-surface-2 p-3 print:hidden" aria-label="Resume templates">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Template library</h2>
        <label className="sr-only" htmlFor="template-category">Template category</label>
        <select id="template-category" className="h-8 max-w-40 rounded-md border bg-background px-2 text-xs" value={category} onChange={(event) => setCategory(event.target.value as TemplateCategory | "All")}>
          <option value="All">All categories</option>
          {TEMPLATE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3" role="radiogroup" aria-label="Choose a resume template">
        {visible.map((template) => (
          <Button
            key={template.id}
            type="button"
            variant={selected === template.id ? "secondary" : "outline"}
            className="h-auto min-w-0 flex-col items-stretch gap-1 p-2 text-left"
            role="radio"
            aria-checked={selected === template.id}
            aria-label={`Select ${template.name} template`}
            onClick={() => onSelect(template.id)}
          >
            <div className={cn("aspect-[0.72] w-full overflow-hidden border border-paper-rule bg-paper px-2 py-1.5 text-paper-foreground", template.page)}>
              <div className={cn("truncate font-bold", template.name)}>{name || "Your Name"}</div>
              <div className={cn("truncate text-[5pt]", template.header)}>{title || "Professional title"}</div>
              <div className={cn("mt-1 truncate border-b border-paper-rule pb-0.5 text-[5pt] font-bold uppercase", template.heading)}>Experience</div>
              <div className="mt-1 h-1 w-4/5 bg-paper-rule/50" />
              <div className="mt-1 h-1 w-full bg-paper-rule/30" />
              <div className="mt-1 h-1 w-5/6 bg-paper-rule/30" />
              <div className={cn("mt-2 truncate border-b border-paper-rule pb-0.5 text-[5pt] font-bold uppercase", template.heading)}>Education</div>
              <div className="mt-1 h-1 w-3/4 bg-paper-rule/30" />
            </div>
            <span className="w-full truncate text-xs">{template.name}</span>
            <span className="w-full truncate text-[10px] font-normal text-muted-foreground">{template.category}</span>
          </Button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">{visible.length} templates</p>
    </section>
  );
}

function SectionManager({ resume, update }: { resume: ReturnType<typeof useResume>["resume"]; update: ReturnType<typeof useResume>["update"] }) {
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  return (
    <section className="document-controls border-b bg-surface-2 p-3 print:hidden" aria-label="Resume sections">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Sections</h2>
        <Button type="button" size="sm" variant="outline" onClick={() => update((current) => ({ ...addBlankCustomSection(current), hidden: current.hidden.filter((key) => key !== "custom") }))}>
          <Plus /> Add custom
        </Button>
      </div>
      <div className="space-y-1">
        {resume.sectionOrder.map((key, index) => {
          const label = sectionLabel(resume, key);
          const visible = !resume.hidden.includes(key);
          return (
            <div className="flex items-center gap-2 border-b border-border/60 py-1.5 last:border-0" key={key}>
              <input
                id={`section-visible-${key}`}
                type="checkbox"
                className="size-4 accent-primary"
                checked={visible}
                aria-label={`Show ${label} section`}
                onChange={(event) => update((current) => setSectionVisible(current, key, event.target.checked))}
              />
              <label htmlFor={`section-visible-${key}`} className={cn("min-w-0 flex-1 truncate text-sm", !visible && "text-muted-foreground")}>{label}</label>
              <Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} up`} title="Move up" disabled={index === 0} onClick={() => update((current) => moveSection(current, key, -1))}><ArrowUp /></Button>
              <Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} down`} title="Move down" disabled={index === resume.sectionOrder.length - 1} onClick={() => update((current) => moveSection(current, key, 1))}><ArrowDown /></Button>
            </div>
          );
        })}
      </div>
      {resume.custom.length > 0 && (
        <div className="mt-3 border-t border-border pt-2">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Custom sections</p>
          {resume.custom.map((custom, index) => (
            <div className="border-b border-border/60 py-2 last:border-0" key={custom.id}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm">{custom.title || "Untitled section"}</span>
                <Button type="button" size="icon" variant="ghost" aria-label={`Move ${custom.title || "custom section"} up`} title="Move up" disabled={index === 0} onClick={() => update((current) => moveCustomSection(current, custom.id, -1))}><ArrowUp /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label={`Move ${custom.title || "custom section"} down`} title="Move down" disabled={index === resume.custom.length - 1} onClick={() => update((current) => moveCustomSection(current, custom.id, 1))}><ArrowDown /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${custom.title || "custom section"}`} title="Delete section" onClick={() => setPendingDelete(custom.id)}><Trash2 /></Button>
              </div>
              {pendingDelete === custom.id && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-l-2 border-destructive pl-3" role="alertdialog" aria-label={`Delete ${custom.title || "custom section"}`}>
                  <p className="text-xs text-muted-foreground">Delete this section and its text?</p>
                  <div className="flex gap-1">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setPendingDelete(null)}>Keep</Button>
                    <Button type="button" size="sm" variant="destructive" onClick={() => { update((current) => removeCustomSection(current, custom.id)); setPendingDelete(null); }}>Delete</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function DocumentStudio() {
  const { resume, update } = useResume();
  const [activeEditor, setActiveEditor] = useState<Editor | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSections, setShowSections] = useState(false);
  const [category, setCategory] = useState<TemplateCategory | "All">("All");
  const pageSize = resume.document?.pageSize ?? "letter";
  const pageClass = pageSize === "a4"
    ? "w-full max-w-[210mm] min-h-[297mm] p-[6%] print:min-h-[297mm] print:w-[210mm] print:p-[14mm]"
    : "w-full max-w-[8.5in] min-h-[11in] p-[6%] print:min-h-[11in] print:w-[8.5in] print:p-[0.6in]";

  useEffect(() => setActiveEditor(null), [resume.id]);

  const template = useMemo(() => templateFor(resume.template), [resume.template]);
  const handleTextChange = (key: string, value: string, content: Parameters<NonNullable<React.ComponentProps<typeof ResumeDocument>["onTextChange"]>>[2]) => {
    const canonicalValue = isDateBlock(key) ? normalizedDate(value) : value;
    update((current) => setDocumentText(current, key, canonicalValue, content));
  };

  return (
    <div className="mx-auto w-full max-w-[8.5in]">
      <div className="document-controls mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Live document</span>
          <label className="sr-only" htmlFor="resume-page-size">Page size</label>
          <select id="resume-page-size" className="h-8 rounded-md border bg-surface px-2 text-xs" value={pageSize} onChange={(event) => update((current) => setPageSize(current, event.target.value as ResumePageSize))}>
            <option value="letter">US Letter</option>
            <option value="a4">A4</option>
          </select>
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" size="sm" variant={showTemplates ? "secondary" : "outline"} aria-expanded={showTemplates} onClick={() => { setShowTemplates((value) => !value); setShowSections(false); }}>Templates</Button>
          <Button type="button" size="sm" variant={showSections ? "secondary" : "outline"} aria-expanded={showSections} onClick={() => { setShowSections((value) => !value); setShowTemplates(false); }}>Sections</Button>
        </div>
      </div>
      {showTemplates && (
        <TemplateGallery
          category={category}
          setCategory={setCategory}
          onSelect={(id) => update((current) => setResumeTemplate(current, id))}
          selected={resume.template}
          name={resume.personal.fullName}
          title={resume.personal.title}
        />
      )}
      {showSections && <SectionManager resume={resume} update={update} />}
      <EditorToolbar editor={activeEditor} />
      <div className="mx-auto w-full overflow-x-auto print:overflow-visible">
        <div id="resume-print" className="mx-auto w-full overflow-hidden rounded-sm shadow-paper ring-1 ring-border print:overflow-visible print:shadow-none print:ring-0">
          <ResumeDocument
            key={resume.id}
            resume={resume}
            editable
            className={cn(pageClass, template.page)}
            onTextChange={handleTextChange}
            onActivate={setActiveEditor}
          />
        </div>
      </div>
    </div>
  );
}