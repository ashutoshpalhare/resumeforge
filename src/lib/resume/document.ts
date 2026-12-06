import type {
  Certification,
  CustomSection,
  Education,
  Experience,
  Personal,
  Project,
  Resume,
  ResumeDocumentState,
  ResumePageSize,
  RichDocumentNode,
  SectionKey,
} from "./types";
import { SECTION_LABELS, uid } from "./types";
import { isTemplateId } from "./templates";

const SECTION_KEYS = Object.keys(SECTION_LABELS) as SectionKey[];
const BASE_ORDER: SectionKey[] = ["summary", "experience", "education", "skills", "projects", "certifications", "achievements", "custom"];
const ALLOWED_NODE_TYPES = new Set(["doc", "paragraph", "heading", "text", "hardBreak", "bulletList", "orderedList", "listItem"]);
const ALLOWED_MARK_TYPES = new Set(["bold", "italic", "strike", "underline", "textStyle", "link"]);
export const ALLOWED_FONTS = new Set([
  "Arial, Helvetica, sans-serif",
  'Georgia, "Times New Roman", serif',
  "Verdana, sans-serif",
  '"Trebuchet MS", sans-serif',
  '"Courier New", monospace',
  '"Inter Variable", Arial, sans-serif',
  '"Source Serif 4 Variable", Georgia, serif',
]);
export const ALLOWED_SIZES = new Set(["8pt", "9pt", "10pt", "11pt", "12pt", "14pt", "16pt", "18pt", "20pt", "24pt", "28pt", "32pt", "36pt"]);
const ALLOWED_COLORS = new Set([
  "var(--resume-ink)",
  "var(--resume-accent)",
  "var(--resume-muted)",
  "var(--resume-blue)",
  "var(--resume-green)",
]);
const ALLOWED_ALIGNMENTS = new Set(["left", "center", "right", "justify"]);
export const ALLOWED_LINE_HEIGHTS = new Set(["1", "1.15", "1.3", "1.5", "1.75", "2"]);
export const ALLOWED_PARAGRAPH_SPACING = new Set(["0pt", "2pt", "4pt", "6pt", "8pt"]);

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function safeId(value: unknown): string {
  return typeof value === "string" && value.length > 0 && value.length < 200 ? value : uid();
}

function distinctEntries<T extends { id: string }>(items: T[]): T[] {
  const ids = new Set<string>();
  return items.map((item) => {
    let id = item.id;
    while (ids.has(id)) id = uid();
    ids.add(id);
    return id === item.id ? item : { ...item, id };
  });
}

function normalizePersonal(value: unknown): Personal {
  const p = record(value) ?? {};
  return {
    fullName: text(p.fullName), title: text(p.title), email: text(p.email), phone: text(p.phone),
    location: text(p.location), linkedin: text(p.linkedin), website: text(p.website),
  };
}

function normalizeExperience(value: unknown): Experience[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    if (!item) return [];
    return [{
      id: safeId(item.id), role: text(item.role), company: text(item.company), location: text(item.location),
      start: text(item.start), end: text(item.end), current: item.current === true, bullets: strings(item.bullets),
    }];
  });
}

function normalizeEducation(value: unknown): Education[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    if (!item) return [];
    return [{
      id: safeId(item.id), degree: text(item.degree), school: text(item.school), location: text(item.location),
      start: text(item.start), end: text(item.end), details: text(item.details),
    }];
  });
}

function normalizeProjects(value: unknown): Project[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    return item ? [{ id: safeId(item.id), name: text(item.name), link: text(item.link), bullets: strings(item.bullets) }] : [];
  });
}

function normalizeCertifications(value: unknown): Certification[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    return item ? [{ id: safeId(item.id), name: text(item.name), issuer: text(item.issuer), date: text(item.date) }] : [];
  });
}

function normalizeCustom(value: unknown): CustomSection[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    return item ? [{ id: safeId(item.id), title: text(item.title), items: strings(item.items) }] : [];
  });
}

function sanitizeAttributes(value: unknown, nodeType: string): RichDocumentNode["attrs"] {
  const attrs = record(value) ?? {};
  const safe: NonNullable<RichDocumentNode["attrs"]> = {};
  if (nodeType === "heading" && [1, 2, 3].includes(Number(attrs.level))) safe.level = Number(attrs.level);
  if (nodeType === "orderedList" && Number.isInteger(attrs.start) && Number(attrs.start) > 0 && Number(attrs.start) < 100_000) safe.start = Number(attrs.start);
  if (["paragraph", "heading"].includes(nodeType)) {
    if (typeof attrs.textAlign === "string" && ALLOWED_ALIGNMENTS.has(attrs.textAlign)) safe.textAlign = attrs.textAlign;
    if (typeof attrs.lineHeight === "string" && ALLOWED_LINE_HEIGHTS.has(attrs.lineHeight)) safe.lineHeight = attrs.lineHeight;
    if (typeof attrs.paragraphSpacing === "string" && ALLOWED_PARAGRAPH_SPACING.has(attrs.paragraphSpacing)) safe.paragraphSpacing = attrs.paragraphSpacing;
  }
  return Object.keys(safe).length ? safe : undefined;
}

export function safeHref(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048 || /[\s\u0000-\u001f\u007f]/.test(value.trim())) return null;
  try {
    const url = new URL(value.trim());
    if (["https:", "http:"].includes(url.protocol) && url.hostname && !url.password && !url.username) return url.href;
    if (["mailto:", "tel:"].includes(url.protocol) && url.pathname) return url.href;
  } catch { /* not an absolute URL */ }
  return null;
}

function sanitizeMark(value: unknown): NonNullable<RichDocumentNode["marks"]>[number] | null {
  const mark = record(value);
  if (!mark || typeof mark.type !== "string" || !ALLOWED_MARK_TYPES.has(mark.type)) return null;
  const attrs = record(mark.attrs) ?? {};
  if (mark.type === "link") {
    const href = safeHref(attrs.href);
    return href ? { type: "link", attrs: { href } } : null;
  }
  if (mark.type !== "textStyle") return { type: mark.type };
  const safe: Record<string, string | number | boolean | null> = {};
  if (typeof attrs.fontFamily === "string" && attrs.fontFamily.length <= 120 && /^[-\p{L}0-9 ,.'"]+$/u.test(attrs.fontFamily)) safe.fontFamily = attrs.fontFamily;
  if (typeof attrs.fontSize === "string") {
    const size = /^(\d{1,3}(?:\.\d{1,3})?|\.\d{1,3})(px|pt|em|rem|%)$/.exec(attrs.fontSize);
    if (size) {
      const amount = Number(size[1]);
      if (size[2] === "%" ? amount >= 50 && amount <= 300 : size[2].endsWith("em") ? amount >= .5 && amount <= 3 : amount >= 5 && amount <= 72) safe.fontSize = attrs.fontSize;
    }
  }
  if (typeof attrs.color === "string" && (ALLOWED_COLORS.has(attrs.color) || /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(attrs.color) || /^(?:rgba?|hsla?)\([\d.,% \/-]{3,70}\)$/i.test(attrs.color) || /^[a-z]{3,22}$/i.test(attrs.color))) safe.color = attrs.color;
  return Object.keys(safe).length ? { type: "textStyle", attrs: safe } : null;
}

function sanitizeNode(value: unknown, depth = 0): RichDocumentNode | null {
  const node = record(value);
  if (!node || typeof node.type !== "string" || !ALLOWED_NODE_TYPES.has(node.type) || depth > 24) return null;
  const result: RichDocumentNode = { type: node.type };
  if (node.type === "text") {
    if (typeof node.text !== "string" || !node.text) return null;
    result.text = node.text;
  }
  const attrs = sanitizeAttributes(node.attrs, node.type);
  if (attrs) result.attrs = attrs;
  const isInline = node.type === "text" || node.type === "hardBreak";
  if (isInline && Array.isArray(node.marks)) {
    const marks = node.marks.map(sanitizeMark).filter((mark): mark is NonNullable<typeof mark> => mark !== null);
    if (marks.length) result.marks = marks;
  }
  if (isInline) return result;
  const children = Array.isArray(node.content) ? node.content.map((child) => sanitizeNode(child, depth + 1)).filter((child): child is RichDocumentNode => child !== null) : [];
  if (node.type === "paragraph" || node.type === "heading") {
    result.content = children.filter((child) => child.type === "text" || child.type === "hardBreak");
  } else if (node.type === "bulletList" || node.type === "orderedList") {
    result.content = children.filter((child) => child.type === "listItem");
    if (!result.content.length) return null;
  } else {
    result.content = children.filter((child) => ["paragraph", "heading", "bulletList", "orderedList"].includes(child.type));
    if (!result.content.length || (node.type === "listItem" && result.content[0].type !== "paragraph")) result.content.unshift({ type: "paragraph" });
  }
  if (!result.content.length) delete result.content;
  return result;
}

export function sanitizeRichContent(value: unknown): RichDocumentNode | null {
  const safe = sanitizeNode(value);
  return safe?.type === "doc" ? safe : null;
}

function normalizeBlocks(value: unknown): Record<string, RichDocumentNode> {
  const source = record(value) ?? {};
  const blocks: Record<string, RichDocumentNode> = {};
  for (const [key, node] of Object.entries(source)) {
    if (!key || key.length > 1000 || ["__proto__", "constructor", "prototype"].includes(key)) continue;
    const safe = sanitizeNode(node);
    if (safe?.type === "doc") blocks[key] = safe;
  }
  return blocks;
}

function normalizeSectionLabels(value: unknown): Partial<Record<SectionKey, string>> {
  const source = record(value) ?? {};
  const labels: Partial<Record<SectionKey, string>> = {};
  for (const key of SECTION_KEYS) {
    const label = source[key];
    if (typeof label === "string" && label.trim()) labels[key] = label.slice(0, 100);
  }
  return labels;
}

function sourceLists(resume: Resume): { key: string; values: string[] }[] {
  return [
    { key: "skills", values: resume.skills },
    { key: "achievements", values: resume.achievements },
    ...resume.experience.map((entry) => ({ key: `experience/${entry.id}/bullets`, values: entry.bullets })),
    ...resume.projects.map((entry) => ({ key: `projects/${entry.id}/bullets`, values: entry.bullets })),
    ...resume.custom.map((entry) => ({ key: `custom/${entry.id}/items`, values: entry.items })),
  ];
}

function reconcileIds(values: string[], oldValues: string[], oldIds: string[], nextIds: string[]): string[] {
  const used = new Set<string>();
  const byValue = new Map<string, string[]>();
  oldValues.forEach((value, index) => {
    const id = oldIds[index];
    if (id) byValue.set(value, [...(byValue.get(value) ?? []), id]);
  });
  const exact = values.map((value) => {
    let id: string | undefined;
    do { id = byValue.get(value)?.shift(); } while (id && used.has(id));
    if (id) used.add(id);
    return id;
  });
  const ids = values.map((_, index) => {
    if (exact[index]) return exact[index]!;
    const samePosition = oldIds[index];
    if (samePosition && !used.has(samePosition)) {
      used.add(samePosition);
      return samePosition;
    }
    const candidate = nextIds[index];
    if (candidate && !used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
    const id = uid();
    used.add(id);
    return id;
  });
  return ids;
}

function normalizeDocumentState(resume: Resume, raw: unknown, previous?: Resume): ResumeDocumentState {
  const incoming = record(raw) ?? {};
  const previousDocument = previous?.document;
  const source = sourceLists(resume);
  const previousLists = previous ? sourceLists(previous) : [];
  const previousByKey = new Map(previousLists.map((list) => [list.key, list.values]));
  const incomingItemIds = record(incoming.itemIds) ?? {};
  const priorItemIds = previousDocument?.itemIds ?? {};
  const itemIds: Record<string, string[]> = {};
  for (const list of source) {
    const priorIds = priorItemIds[list.key] ?? strings(incomingItemIds[list.key]);
    const priorValues = previousByKey.get(list.key) ?? list.values;
    itemIds[list.key] = reconcileIds(list.values, priorValues, priorIds, strings(incomingItemIds[list.key]));
  }
  const incomingBlocks = normalizeBlocks(incoming.blocks);
  const blocks = { ...(previousDocument?.blocks ?? {}), ...incomingBlocks };
  const pageSize: ResumePageSize = incoming.pageSize === "a4" || incoming.pageSize === "letter"
    ? incoming.pageSize
    : previousDocument?.pageSize ?? "letter";
  const rawOutline = Array.isArray(incoming.outline) ? incoming.outline : previousDocument?.outline;
  const allowedOutline = new Set([...SECTION_KEYS.filter((key) => key !== "custom"), ...resume.custom.map((entry) => blockKey("custom", entry.id))]);
  const outline = rawOutline ? [...new Set(strings(rawOutline).filter((key) => allowedOutline.has(key)))] : undefined;
  return {
    version: 1,
    pageSize,
    blocks,
    itemIds,
    ...(outline ? { outline } : {}),
    sectionLabels: normalizeSectionLabels({ ...(previousDocument?.sectionLabels ?? {}), ...(record(incoming.sectionLabels) ?? {}) }),
  };
}

export function blockKey(...segments: string[]): string {
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

export function blockItemId(resume: Resume, listKey: string, index: number): string {
  return resume.document?.itemIds[listKey]?.[index] ?? `item-${index}`;
}

export function ensureDocument(resume: Resume, pageSize: ResumePageSize = "letter"): ResumeDocumentState {
  return resume.document ?? normalizeDocumentState(resume, { pageSize });
}

export function reconcileResume(previous: Resume, next: Resume): Resume {
  const document = normalizeDocumentState(next, next.document ?? previous.document ?? {}, previous);
  return { ...next, document };
}

export function normalizeResume(input: unknown): Resume | null {
  const raw = record(input);
  if (!raw || !record(raw.personal) || !Array.isArray(raw.experience)) return null;
  const rawOrder = Array.isArray(raw.sectionOrder) ? raw.sectionOrder.filter((key): key is SectionKey => typeof key === "string" && SECTION_KEYS.includes(key as SectionKey)) : [];
  const order = [...new Set([...rawOrder, ...BASE_ORDER])];
  const hidden = Array.isArray(raw.hidden) ? [...new Set(raw.hidden.filter((key): key is SectionKey => typeof key === "string" && SECTION_KEYS.includes(key as SectionKey)))] : [];
  const resume: Resume = {
    id: safeId(raw.id), name: text(raw.name, "Imported resume"), template: isTemplateId(raw.template) ? raw.template : "classic",
    updatedAt: typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
    personal: normalizePersonal(raw.personal), summary: text(raw.summary), experience: distinctEntries(normalizeExperience(raw.experience)),
    education: distinctEntries(normalizeEducation(raw.education)), skills: strings(raw.skills), projects: distinctEntries(normalizeProjects(raw.projects)),
    certifications: distinctEntries(normalizeCertifications(raw.certifications)), achievements: strings(raw.achievements), custom: distinctEntries(normalizeCustom(raw.custom)),
    sectionOrder: order, hidden, jobDescription: text(raw.jobDescription),
  };
  resume.document = normalizeDocumentState(resume, raw.document);
  return resume;
}

export function setDocumentText(resume: Resume, key: string, value: string, content: RichDocumentNode): Resume {
  const segments = key.split("/").map((segment) => {
    try { return decodeURIComponent(segment); } catch { return segment; }
  });
  const document = ensureDocument(resume);
  const nextDocument: ResumeDocumentState = { ...document, blocks: { ...document.blocks, [key]: sanitizeNode(content) ?? { type: "doc", content: [{ type: "paragraph" }] } } };
  const [kind, id, field, itemId] = segments;
  const next: Resume = { ...resume, document: nextDocument };

  if (kind === "personal" && id && ["fullName", "title", "email", "phone", "location", "linkedin", "website"].includes(id)) {
    next.personal = { ...resume.personal, [id as keyof Personal]: value };
  } else if (kind === "summary") {
    next.summary = value;
  } else if (kind === "heading" && id && SECTION_KEYS.includes(id as SectionKey)) {
    next.document = { ...nextDocument, sectionLabels: { ...nextDocument.sectionLabels, [id as SectionKey]: value } };
  } else if (kind === "experience" && id && field) {
    next.experience = resume.experience.map((entry) => {
      if (entry.id !== id) return entry;
      if (field === "bullets" && itemId) return { ...entry, bullets: entry.bullets.map((bullet, index) => blockItemId(resume, `experience/${id}/bullets`, index) === itemId ? value : bullet) };
      if (["role", "company", "location", "start", "end"].includes(field)) return { ...entry, [field]: value };
      return entry;
    });
  } else if (kind === "education" && id && field) {
    next.education = resume.education.map((entry) => entry.id === id && ["degree", "school", "location", "start", "end", "details"].includes(field) ? { ...entry, [field]: value } : entry);
  } else if (kind === "projects" && id && field) {
    next.projects = resume.projects.map((entry) => {
      if (entry.id !== id) return entry;
      if (field === "bullets" && itemId) return { ...entry, bullets: entry.bullets.map((bullet, index) => blockItemId(resume, `projects/${id}/bullets`, index) === itemId ? value : bullet) };
      return field === "name" || field === "link" ? { ...entry, [field]: value } : entry;
    });
  } else if (kind === "certifications" && id && field) {
    next.certifications = resume.certifications.map((entry) => entry.id === id && ["name", "issuer", "date"].includes(field) ? { ...entry, [field]: value } : entry);
  } else if (kind === "skills" && id) {
    next.skills = resume.skills.map((skill, index) => blockItemId(resume, "skills", index) === id ? value : skill);
  } else if (kind === "achievements" && id) {
    next.achievements = resume.achievements.map((item, index) => blockItemId(resume, "achievements", index) === id ? value : item);
  } else if (kind === "custom" && id && field) {
    next.custom = resume.custom.map((entry) => {
      if (entry.id !== id) return entry;
      if (field === "title") return { ...entry, title: value };
      return field === "items" && itemId
        ? { ...entry, items: entry.items.map((item, index) => blockItemId(resume, `custom/${id}/items`, index) === itemId ? value : item) }
        : entry;
    });
  }
  return next;
}

export function sectionLabel(resume: Resume, key: SectionKey): string {
  return resume.document?.sectionLabels[key]?.trim() || SECTION_LABELS[key];
}

export function addBlankExperience(resume: Resume): Resume {
  return { ...resume, experience: [...resume.experience, { id: uid(), role: "", company: "", location: "", start: "", end: "", current: false, bullets: [""] }] };
}

export function addBlankEducation(resume: Resume): Resume {
  return { ...resume, education: [...resume.education, { id: uid(), degree: "", school: "", location: "", start: "", end: "", details: "" }] };
}

export function addBlankProject(resume: Resume): Resume {
  return { ...resume, projects: [...resume.projects, { id: uid(), name: "", link: "", bullets: [""] }] };
}

export function addBlankCertification(resume: Resume): Resume {
  return { ...resume, certifications: [...resume.certifications, { id: uid(), name: "", issuer: "", date: "" }] };
}

export function addBlankCustomSection(resume: Resume): Resume {
  const custom: CustomSection = { id: uid(), title: "Additional", items: [""] };
  return { ...resume, custom: [...resume.custom, custom] };
}