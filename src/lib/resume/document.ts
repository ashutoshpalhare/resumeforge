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
const ALLOWED_MARK_TYPES = new Set(["bold", "italic", "strike", "underline", "textStyle"]);
const ALLOWED_FONTS = new Set([
  "Arial, Helvetica, sans-serif",
  'Georgia, "Times New Roman", serif',
  "Verdana, sans-serif",
  '"Trebuchet MS", sans-serif',
  '"Courier New", monospace',
]);
const ALLOWED_SIZES = new Set(["8pt", "9pt", "10pt", "11pt", "12pt", "14pt", "16pt", "18pt", "24pt"]);
const ALLOWED_COLORS = new Set([
  "var(--resume-ink)",
  "var(--resume-accent)",
  "var(--resume-muted)",
  "var(--resume-blue)",
  "var(--resume-green)",
]);
const ALLOWED_ALIGNMENTS = new Set(["left", "center", "right", "justify"]);
const ALLOWED_LINE_HEIGHTS = new Set(["1", "1.15", "1.3", "1.5", "1.75", "2"]);
const ALLOWED_PARAGRAPH_SPACING = new Set(["0pt", "2pt", "4pt", "6pt", "8pt"]);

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

function normalizePersonal(value: unknown): Personal {
  const p = record(value) ?? {};
  return {
    fullName: text(p["fullName"]), title: text(p["title"]), email: text(p["email"]), phone: text(p["phone"]),
    location: text(p["location"]), linkedin: text(p["linkedin"]), website: text(p["website"]),
  };
}

function normalizeExperience(value: unknown): Experience[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    if (!item) return [];
    return [{
      id: safeId(item["id"]), role: text(item["role"]), company: text(item["company"]), location: text(item["location"]),
      start: text(item["start"]), end: text(item["end"]), current: item["current"] === true, bullets: strings(item["bullets"]),
    }];
  });
}

function normalizeEducation(value: unknown): Education[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    if (!item) return [];
    return [{
      id: safeId(item["id"]), degree: text(item["degree"]), school: text(item["school"]), location: text(item["location"]),
      start: text(item["start"]), end: text(item["end"]), details: text(item["details"]),
    }];
  });
}

function normalizeProjects(value: unknown): Project[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    return item ? [{ id: safeId(item["id"]), name: text(item["name"]), link: text(item["link"]), bullets: strings(item["bullets"]) }] : [];
  });
}

function normalizeCertifications(value: unknown): Certification[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    return item ? [{ id: safeId(item["id"]), name: text(item["name"]), issuer: text(item["issuer"]), date: text(item["date"]) }] : [];
  });
}

function normalizeCustom(value: unknown): CustomSection[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    return item ? [{ id: safeId(item["id"]), title: text(item["title"]), items: strings(item["items"]) }] : [];
  });
}

function sanitizeAttributes(value: unknown, nodeType: string): RichDocumentNode["attrs"] {
  const attrs = record(value) ?? {};
  const safe: NonNullable<RichDocumentNode["attrs"]> = {};
  if (nodeType === "heading" && [1, 2, 3].includes(Number(attrs["level"]))) safe.level = Number(attrs["level"]);
  if (nodeType === "orderedList" && Number.isInteger(attrs["start"]) && Number(attrs["start"]) > 0 && Number(attrs["start"]) < 1000) safe.start = Number(attrs["start"]);
  if (["paragraph", "heading"].includes(nodeType)) {
    if (typeof attrs["textAlign"] === "string" && ALLOWED_ALIGNMENTS.has(attrs["textAlign"])) safe.textAlign = attrs["textAlign"];
    if (typeof attrs["lineHeight"] === "string" && ALLOWED_LINE_HEIGHTS.has(attrs["lineHeight"])) safe.lineHeight = attrs["lineHeight"];
    if (typeof attrs["paragraphSpacing"] === "string" && ALLOWED_PARAGRAPH_SPACING.has(attrs["paragraphSpacing"])) safe.paragraphSpacing = attrs["paragraphSpacing"];
  }
  return Object.keys(safe).length ? safe : undefined;
}

function sanitizeMark(value: unknown): RichDocumentNode["marks"][number] | null {
  const mark = record(value);
  const type = mark?.["type"];
  if (!mark || typeof type !== "string" || !ALLOWED_MARK_TYPES.has(type)) return null;
  if (type !== "textStyle") return { type };
  const attrs = record(mark["attrs"]) ?? {};
  const safe: Record<string, string | number | boolean | null> = {};
  if (typeof attrs["fontFamily"] === "string" && ALLOWED_FONTS.has(attrs["fontFamily"])) safe.fontFamily = attrs["fontFamily"];
  if (typeof attrs["fontSize"] === "string" && ALLOWED_SIZES.has(attrs["fontSize"])) safe.fontSize = attrs["fontSize"];
  if (typeof attrs["color"] === "string" && ALLOWED_COLORS.has(attrs["color"])) safe.color = attrs["color"];
  return Object.keys(safe).length ? { type: "textStyle", attrs: safe } : null;
}

function sanitizeNode(value: unknown, depth = 0): RichDocumentNode | null {
  const node = record(value);
  const type = node?.["type"];
  if (!node || typeof type !== "string" || !ALLOWED_NODE_TYPES.has(type) || depth > 24) return null;
  const result: RichDocumentNode = { type };
  if (type === "text" && typeof node["text"] === "string") result.text = node["text"].slice(0, 100_000);
  const attrs = sanitizeAttributes(node["attrs"], type);
  if (attrs) result.attrs = attrs;
  if (Array.isArray(node["marks"])) {
    const marks = node["marks"].map(sanitizeMark).filter((mark): mark is NonNullable<typeof mark> => mark !== null);
    if (marks.length) result.marks = marks;
  }
  if (Array.isArray(node["content"])) {
    result.content = node["content"].map((child) => sanitizeNode(child, depth + 1)).filter((child): child is RichDocumentNode => child !== null);
  }
  return result;
}

function normalizeBlocks(value: unknown): Record<string, RichDocumentNode> {
  const source = record(value) ?? {};
  const blocks: Record<string, RichDocumentNode> = {};
  for (const [key, node] of Object.entries(source)) {
    if (!key || key.length > 500) continue;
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
  const ids = values.map((value, index) => {
    const matched = oldValues.findIndex((previous, previousIndex) => previous === value && !used.has(oldIds[previousIndex] ?? ""));
    if (matched >= 0) {
      const id = oldIds[matched] ?? uid();
      used.add(id);
      return id;
    }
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
  const incomingItemIds = record(incoming["itemIds"]) ?? {};
  const priorItemIds = previousDocument?.itemIds ?? {};
  const itemIds: Record<string, string[]> = {};
  for (const list of source) {
    const priorIds = priorItemIds[list.key] ?? strings(incomingItemIds[list.key]);
    const priorValues = previousByKey.get(list.key) ?? list.values;
    itemIds[list.key] = reconcileIds(list.values, priorValues, priorIds, strings(incomingItemIds[list.key]));
  }
  const incomingBlocks = normalizeBlocks(incoming["blocks"]);
  const blocks = { ...(previousDocument?.blocks ?? {}), ...incomingBlocks };
  const pageSize: ResumePageSize = incoming["pageSize"] === "a4" || incoming["pageSize"] === "letter"
    ? incoming["pageSize"]
    : previousDocument?.pageSize ?? "letter";
  return {
    version: 1,
    pageSize,
    blocks,
    itemIds,
    sectionLabels: normalizeSectionLabels({ ...(previousDocument?.sectionLabels ?? {}), ...(record(incoming["sectionLabels"]) ?? {}) }),
  };
}

export function blockKey(...segments: string[]): string {
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

export function blockItemId(resume: Resume, listKey: string, index: number): string {
  return resume.document?.itemIds[listKey]?.[index] ?? `item-${index}`;
}

export function ensureDocument(resume: Resume, pageSize: ResumePageSize = "letter"): ResumeDocumentState {
  return normalizeDocumentState(resume, resume.document ?? { pageSize }, undefined);
}

export function setResumeTemplate(resume: Resume, template: Resume["template"]): Resume {
  return { ...resume, template };
}

export function setPageSize(resume: Resume, pageSize: ResumePageSize): Resume {
  return { ...resume, document: { ...ensureDocument(resume), pageSize } };
}

export function setSectionVisible(resume: Resume, key: SectionKey, visible: boolean): Resume {
  const hidden = visible
    ? resume.hidden.filter((section) => section !== key)
    : [...new Set([...resume.hidden, key])];
  return { ...resume, hidden };
}

export function moveSection(resume: Resume, key: SectionKey, direction: -1 | 1): Resume {
  const order = [...resume.sectionOrder];
  const index = order.indexOf(key);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return resume;
  const current = order[index];
  const adjacent = order[nextIndex];
  if (!current || !adjacent) return resume;
  order[index] = adjacent;
  order[nextIndex] = current;
  return { ...resume, sectionOrder: order };
}

export function moveCustomSection(resume: Resume, id: string, direction: -1 | 1): Resume {
  const custom = [...resume.custom];
  const index = custom.findIndex((section) => section.id === id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= custom.length) return resume;
  const current = custom[index];
  const adjacent = custom[nextIndex];
  if (!current || !adjacent) return resume;
  custom[index] = adjacent;
  custom[nextIndex] = current;
  return { ...resume, custom };
}

export function removeCustomSection(resume: Resume, id: string): Resume {
  const custom = resume.custom.filter((section) => section.id !== id);
  if (custom.length === resume.custom.length) return resume;
  const document = ensureDocument(resume);
  const prefix = `${blockKey("custom", id)}/`;
  const blocks = Object.fromEntries(Object.entries(document.blocks).filter(([key]) => !key.startsWith(prefix)));
  const itemIds = { ...document.itemIds };
  delete itemIds[`custom/${id}/items`];
  return { ...resume, custom, document: { ...document, blocks, itemIds } };
}

export function reconcileResume(previous: Resume, next: Resume): Resume {
  const document = normalizeDocumentState(next, next.document ?? previous.document ?? {}, previous);
  return { ...next, document };
}

export function normalizeResume(input: unknown): Resume | null {
  const raw = record(input);
  if (!raw || !record(raw["personal"]) || !Array.isArray(raw["experience"])) return null;
  const rawOrder = Array.isArray(raw["sectionOrder"]) ? raw["sectionOrder"].filter((key): key is SectionKey => typeof key === "string" && SECTION_KEYS.includes(key as SectionKey)) : [];
  const order = [...new Set([...rawOrder, ...BASE_ORDER])];
  const hidden = Array.isArray(raw["hidden"]) ? [...new Set(raw["hidden"].filter((key): key is SectionKey => typeof key === "string" && SECTION_KEYS.includes(key as SectionKey)))] : [];
  const resume: Resume = {
    id: safeId(raw["id"]), name: text(raw["name"], "Imported resume"), template: isTemplateId(raw["template"]) ? raw["template"] : "classic",
    updatedAt: typeof raw["updatedAt"] === "number" && Number.isFinite(raw["updatedAt"]) ? raw["updatedAt"] : Date.now(),
    personal: normalizePersonal(raw["personal"]), summary: text(raw["summary"]), experience: normalizeExperience(raw["experience"]),
    education: normalizeEducation(raw["education"]), skills: strings(raw["skills"]), projects: normalizeProjects(raw["projects"]),
    certifications: normalizeCertifications(raw["certifications"]), achievements: strings(raw["achievements"]), custom: normalizeCustom(raw["custom"]),
    sectionOrder: order, hidden, jobDescription: text(raw["jobDescription"]),
  };
  resume.document = normalizeDocumentState(resume, raw["document"]);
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
    if (kind === "experience" && id && field) {
    next.experience = resume.experience.map((entry) => {
      if (entry.id !== id) return entry;
      if (field === "bullets" && itemId) return { ...entry, bullets: entry.bullets.map((bullet, index) => blockItemId(resume, `experience/${id}/bullets`, index) === itemId ? value : bullet) };
      if (["role", "company", "location", "start", "end"].includes(field)) {
        return field === "end"
          ? { ...entry, end: value.toLowerCase() === "present" ? "" : value, current: value.toLowerCase() === "present" }
          : { ...entry, [field]: value };
      }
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