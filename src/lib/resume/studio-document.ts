import { addBlankCertification, addBlankEducation, addBlankExperience, addBlankProject, blockItemId, blockKey, ensureDocument, reconcileResume, safeHref, sanitizeRichContent, sectionLabel } from "./document";
import { fmtDate } from "./dates";
import { SECTION_LABELS, type Personal, type Resume, type RichDocumentNode, type SectionKey, uid } from "./types";

export type BuiltInSection = Exclude<SectionKey, "custom">;
export const SECTION_KEYS: BuiltInSection[] = ["summary", "experience", "education", "skills", "projects", "certifications", "achievements"];
export const CONTACT_FIELDS: { key: keyof Personal; label: string }[] = [
  { key: "fullName", label: "Full name" }, { key: "title", label: "Professional title" },
  { key: "email", label: "Email address" }, { key: "phone", label: "Phone number" },
  { key: "location", label: "Location" }, { key: "linkedin", label: "LinkedIn" }, { key: "website", label: "Website" },
];
const CUSTOM = "custom/";

export function outlineKeys(resume: Resume): string[] {
  const custom = resume.custom.map((part) => blockKey("custom", part.id));
  const valid = new Set([...SECTION_KEYS, ...custom]);
  if (resume.document?.outline) return resume.document.outline.filter((key) => valid.has(key));
  return resume.sectionOrder.flatMap((key) => {
    if (resume.hidden.includes(key)) return [];
    if (key === "custom") return custom;
    if (key === "summary" || resume[key].length) return [key];
    return [];
  });
}

export function outlineLabel(resume: Resume, key: string) {
  if (key === "contact") return "Contact Details";
  if (key.startsWith(CUSTOM)) return resume.custom.find((entry) => blockKey("custom", entry.id) === key)?.title || "Custom section";
  return resume.document?.sectionLabels[key as SectionKey] || ({ summary: "Professional Summary", experience: "Work Experience" }[key as "summary" | "experience"] ?? SECTION_LABELS[key as SectionKey] ?? key);
}

export function withOutline(resume: Resume, outline: string[]): Resume {
  const order = outline.flatMap((key): SectionKey[] => key.startsWith(CUSTOM) ? ["custom"] : SECTION_KEYS.includes(key as BuiltInSection) ? [key as BuiltInSection] : []);
  const hidden = [...SECTION_KEYS.filter((key) => !outline.includes(key)), ...(!outline.some((key) => key.startsWith(CUSTOM)) ? ["custom" as const] : [])];
  return { ...resume, sectionOrder: [...new Set([...order, ...resume.sectionOrder])], hidden, document: { ...ensureDocument(resume), outline } };
}

export function addEntry(resume: Resume, key: string): Resume {
  if (key === "experience") return addBlankExperience(resume);
  if (key === "education") return addBlankEducation(resume);
  if (key === "projects") return addBlankProject(resume);
  if (key === "certifications") return addBlankCertification(resume);
  return resume;
}

export function createSection(resume: Resume, key: string, title = ""): { resume: Resume; key: string } {
  const order = outlineKeys(resume);
  if (key === "new-custom") {
    const id = uid();
    key = blockKey("custom", id);
    return { resume: withOutline({ ...resume, custom: [...resume.custom, { id, title: title.trim() || "Additional", items: [""] }] }, [...order, key]), key };
  }
  if (order.includes(key)) return { resume, key };
  let next = resume;
  if (isEntrySection(key) && !resume[key].length) next = addEntry(resume, key);
  return { resume: withOutline(next, [...order, key]), key };
}

export function isEntrySection(key: string): key is "experience" | "education" | "projects" | "certifications" {
  return ["experience", "education", "projects", "certifications"].includes(key);
}

export function removeEntry(resume: Resume, key: string, id: string): Resume {
  switch (key) {
    case "experience": return { ...resume, experience: resume.experience.filter((e) => e.id !== id) };
    case "education": return { ...resume, education: resume.education.filter((e) => e.id !== id) };
    case "projects": return { ...resume, projects: resume.projects.filter((e) => e.id !== id) };
    case "certifications": return { ...resume, certifications: resume.certifications.filter((e) => e.id !== id) };
    default: return resume;
  }
}

export function paragraph(value = "", marks?: RichDocumentNode["marks"]): RichDocumentNode {
  const content: RichDocumentNode[] = [];
  value.replace(/\r\n?/g, "\n").split("\n").forEach((line, index) => {
    if (index) content.push({ type: "hardBreak" });
    if (line) content.push({ type: "text", text: line, ...(marks?.length ? { marks } : {}) });
  });
  return { type: "paragraph", ...(content.length ? { content } : {}) };
}

export function plainRich(node: RichDocumentNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const separator = ["paragraph", "heading"].includes(node.type) ? "" : "\n";
  return (node.content ?? []).map(plainRich).join(separator);
}

function visibleList(blocks: RichDocumentNode[]): string[] {
  return blocks.flatMap((node) => (node.type === "bulletList" || node.type === "orderedList") ? (node.content ?? []).map(plainRich) : [plainRich(node)]).map((text) => text.trim()).filter(Boolean);
}

function group(kind: string, content: RichDocumentNode[], options: { key?: string; inactive?: boolean } = {}): RichDocumentNode {
  return { type: "resumeGroup", attrs: { kind, ...options }, content };
}

function dateFromText(value: string, previous = ""): string {
  if (value === fmtDate(previous)) return previous;
  const match = /^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})$/i.exec(value);
  if (!match) return value;
  const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(match[1].slice(0, 3).toLowerCase()) + 1;
  return `${match[2]}-${String(month).padStart(2, "0")}`;
}

export function buildStudioDocument(resume: Resume): RichDocumentNode {
  const { blocks } = ensureDocument(resume);
  const outline = outlineKeys(resume);
  const inOutline = new Set(outline);
  function field(key: string, value: string, kind: string, label: string, fallback?: RichDocumentNode[]): RichDocumentNode {
    return { type: "resumeField", attrs: { key, kind, label }, content: blocks[key]?.content?.length ? blocks[key].content : fallback ?? [paragraph(value)] };
  }
  const contact = CONTACT_FIELDS.map(({ key, label }) => {
    const value = resume.personal[key];
    const href = key === "email" ? safeHref(`mailto:${value}`) : (key === "website" || key === "linkedin") && value ? safeHref(/^https?:\/\//i.test(value) ? value : `https://${value}`) : null;
    const content = [paragraph(value, href ? [{ type: "link", attrs: { href } }] : undefined)];
    return field(blockKey("personal", key), value, key === "fullName" ? "name" : key === "title" ? "title" : "contact", label, content);
  });
  const header = group("header", [contact[0], contact[1], group("contact", contact.slice(2))], { key: "contact" });

  function list(key: string, values: string[], label: string, inline = false) {
    const parts = values.map((value, i) => {
      const itemKey = `${key}/${encodeURIComponent(blockItemId(resume, key, i))}`;
      return blocks[itemKey]?.content?.length ? blocks[itemKey].content! : [paragraph(value)];
    });
    let fallback: RichDocumentNode[];
    if (inline) {
      fallback = parts.every((part) => part.length === 1 && part[0].type === "paragraph" && !part[0].attrs)
        ? [{ type: "paragraph", content: parts.flatMap((part, i) => [...(i ? [{ type: "text", text: ", " }] : []), ...(part[0].content ?? [])]) }]
        : parts.flat();
    } else {
      fallback = [{ type: "bulletList", content: (parts.length ? parts : [[paragraph()]]).map((part) => ({ type: "listItem", content: part[0]?.type === "paragraph" ? part : [paragraph(), ...part] })) }];
    }
    return field(key, "", "body", label, fallback);
  }
  function itemField(section: string, id: string, name: string, value: string, kind: string, label: string) {
    const href = name === "link" && value ? safeHref(/^https?:\/\//i.test(value) ? value : `https://${value}`) : null;
    return field(blockKey(section, id, name), value, kind, label, href ? [paragraph(value, [{ type: "link", attrs: { href } }])] : undefined);
  }
  function range(section: string, id: string, start: string, end: string, current = false) {
    return group("dates", [itemField(section, id, "start", fmtDate(start), "date", "Start date"), itemField(section, id, "end", current ? "Present" : fmtDate(end), "date", "End date")]);
  }
  function entryHead(title: RichDocumentNode, dates?: RichDocumentNode, meta?: RichDocumentNode[]) {
    return group("entry-head", [group("title-row", dates ? [title, dates] : [title]), ...(meta?.length ? [group("entry-meta", meta)] : [])]);
  }
  function entry(id: string, children: RichDocumentNode[]) { return group("entry", children, { key: id }); }

  function section(key: string): RichDocumentNode {
    let body: RichDocumentNode[] = [];
    let heading = field(blockKey("heading", key), sectionLabel(resume, key as SectionKey), "heading", "Section heading");
    switch (key) {
      case "summary": body = [field("summary", resume.summary, "body", "Write your professional summary…")]; break;
      case "skills": body = [list("skills", resume.skills, "Add comma-separated skills…", true)]; break;
      case "achievements": body = [list("achievements", resume.achievements, "Add an achievement…")]; break;
      case "experience": body = resume.experience.map((e) => entry(e.id, [
        entryHead(itemField(key, e.id, "role", e.role, "entry-title", "Job title"), range(key, e.id, e.start, e.end, e.current), [itemField(key, e.id, "company", e.company, "meta", "Company"), itemField(key, e.id, "location", e.location, "meta", "Location")]),
        list(blockKey(key, e.id, "bullets"), e.bullets, "Describe your responsibilities and results…"),
      ])); break;
      case "education": body = resume.education.map((e) => entry(e.id, [
        entryHead(itemField(key, e.id, "degree", e.degree, "entry-title", "Degree or qualification"), range(key, e.id, e.start, e.end), [itemField(key, e.id, "school", e.school, "meta", "School"), itemField(key, e.id, "location", e.location, "meta", "Location")]),
        itemField(key, e.id, "details", e.details, "optional", "Add education details…"),
      ])); break;
      case "projects": body = resume.projects.map((p) => entry(p.id, [
        entryHead(itemField(key, p.id, "name", p.name, "entry-title", "Project title"), undefined, [itemField(key, p.id, "link", p.link, "meta", "Project link")]),
        list(blockKey(key, p.id, "bullets"), p.bullets, "Describe the project…"),
      ])); break;
      case "certifications": body = resume.certifications.map((c) => entry(c.id, [
        entryHead(itemField(key, c.id, "name", c.name, "entry-title", "Certification name"), itemField(key, c.id, "date", fmtDate(c.date), "date", "Date"), [itemField(key, c.id, "issuer", c.issuer, "meta", "Issuer")]),
      ])); break;
      default: {
        const custom = resume.custom.find((e) => blockKey("custom", e.id) === key);
        if (custom) {
          heading = field(`${key}/title`, custom.title, "heading", "Section heading");
          body = [list(`${key}/items`, custom.items, "Add a detail…")];
        }
      }
    }
    return group("section", [heading, ...body], { key, inactive: !inOutline.has(key) });
  }
  const all = [...new Set([...outline, ...SECTION_KEYS, ...resume.custom.map((e) => blockKey("custom", e.id))])];
  return { type: "doc", content: [header, ...all.map(section)] };
}

export function projectStudioDocument(previous: Resume, doc: RichDocumentNode): Resume {
  const document = ensureDocument(previous);
  const blocks = { ...document.blocks };
  const fields = new Map<string, RichDocumentNode>();
  function collect(node: RichDocumentNode) {
    const key = node.attrs?.key;
    if (node.type === "resumeField" && typeof key === "string" && !fields.has(key)) {
      const value = sanitizeRichContent({ type: "doc", content: node.content });
      if (value) fields.set(key, value);
      return;
    }
    node.content?.forEach(collect);
  }
  collect(doc);
  const plain = (key: string, old = "") => fields.has(key) ? plainRich(fields.get(key)!).trim() : old;
  const list = (key: string, old: string[]) => fields.has(key) ? visibleList(fields.get(key)?.content ?? []) : old;
  const groups = (doc.content ?? []).filter((node) => node.type === "resumeGroup" && node.attrs?.kind === "section");
  const order = [...new Set(groups.flatMap((node) => typeof node.attrs?.key === "string" && !node.attrs.inactive ? [node.attrs.key] : []))];
  const entries = (section: BuiltInSection) => [...new Set(groups.find((node) => node.attrs?.key === section)?.content?.flatMap((node) => node.attrs?.kind === "entry" && typeof node.attrs.key === "string" ? [node.attrs.key] : []) ?? [])];
  const personal = { ...previous.personal };
  CONTACT_FIELDS.forEach(({ key }) => { personal[key] = plain(blockKey("personal", key), personal[key]); });
  const labels = { ...document.sectionLabels };
  SECTION_KEYS.forEach((key) => {
    const label = plain(blockKey("heading", key), sectionLabel(previous, key));
    if (label && (label !== SECTION_LABELS[key] || labels[key])) labels[key] = label;
  });
  for (const [key, value] of fields) {
    if (!["__proto__", "prototype", "constructor"].includes(key)) blocks[key] = value;
  }
  const next = withOutline({
    ...previous, personal, summary: plain("summary", previous.summary),
    skills: fields.has("skills") ? (plain("skills") === previous.skills.join(", ") ? previous.skills : visibleList(fields.get("skills")?.content ?? []).flatMap((text) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean))) : previous.skills,
    achievements: list("achievements", previous.achievements),
    experience: entries("experience").map((id) => {
      const old = previous.experience.find((e) => e.id === id);
      const get = (field: string, fallback = "") => plain(blockKey("experience", id, field), fallback);
      const end = get("end", old?.current ? "Present" : fmtDate(old?.end ?? ""));
      const current = /^(present|current|now)$/i.test(end);
      return { id, role: get("role", old?.role), company: get("company", old?.company), location: get("location", old?.location), start: dateFromText(get("start", fmtDate(old?.start ?? "")), old?.start), end: current ? old?.end ?? "" : dateFromText(end, old?.end), current, bullets: list(blockKey("experience", id, "bullets"), old?.bullets ?? []) };
    }),
    education: entries("education").map((id) => {
      const old = previous.education.find((e) => e.id === id);
      const get = (field: string, fallback = "") => plain(blockKey("education", id, field), fallback);
      return { id, degree: get("degree", old?.degree), school: get("school", old?.school), location: get("location", old?.location), start: dateFromText(get("start", fmtDate(old?.start ?? "")), old?.start), end: dateFromText(get("end", fmtDate(old?.end ?? "")), old?.end), details: get("details", old?.details) };
    }),
    projects: entries("projects").map((id) => {
      const old = previous.projects.find((e) => e.id === id);
      return { id, name: plain(blockKey("projects", id, "name"), old?.name), link: plain(blockKey("projects", id, "link"), old?.link), bullets: list(blockKey("projects", id, "bullets"), old?.bullets ?? []) };
    }),
    certifications: entries("certifications").map((id) => {
      const old = previous.certifications.find((e) => e.id === id);
      return { id, name: plain(blockKey("certifications", id, "name"), old?.name), issuer: plain(blockKey("certifications", id, "issuer"), old?.issuer), date: dateFromText(plain(blockKey("certifications", id, "date"), fmtDate(old?.date ?? "")), old?.date) };
    }),
    custom: groups.flatMap((node) => {
      const key = node.attrs?.key;
      if (typeof key !== "string" || !key.startsWith(CUSTOM)) return [];
      let id: string;
      try { id = decodeURIComponent(key.slice(CUSTOM.length)); } catch { return []; }
      const old = previous.custom.find((e) => e.id === id);
      return [{ id, title: plain(`${key}/title`, old?.title ?? "Additional"), items: list(`${key}/items`, old?.items ?? []) }];
    }),
    document: { ...document, blocks, sectionLabels: labels },
  }, order);
  return reconcileResume(previous, next);
}
