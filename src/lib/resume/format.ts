import { blockKey } from "./document";
import { fmtDate, fmtRange } from "./dates";
import { outlineKeys, plainRich } from "./studio-document";
import { type Resume, type RichDocumentNode, type SectionKey, SECTION_LABELS } from "./types";

export { fmtDate, fmtRange };
export function contactLine(r: Resume): string[] {
  const p = r.personal;
  return [p.email, p.phone, p.location, p.linkedin, p.website].filter(Boolean);
}

export function visibleSections(r: Resume) {
  return [...new Set(outlineKeys(r).map((key) => (key.startsWith("custom/") ? "custom" : key) as SectionKey))];
}

function listText(r: Resume, key: string, fallback: string[]): string[] {
  const block = r.document?.blocks[key];
  if (!block) return fallback.filter(Boolean).map((line) => `- ${line}`);
  function render(node: RichDocumentNode, depth = 0): string[] {
    if (node.type === "bulletList" || node.type === "orderedList") {
      return (node.content ?? []).flatMap((item, i) => {
        const prefix = node.type === "orderedList" ? `${Number(node.attrs?.start ?? 1) + i}. ` : "- ";
        const content = item.content ?? [];
        const lines = content.flatMap((child) => child.type.endsWith("List") ? render(child, depth + 1) : [plainRich(child).trim()]).filter(Boolean);
        return lines.length ? [`${"  ".repeat(depth)}${prefix}${lines[0]}`, ...lines.slice(1)] : [];
      });
    }
    return plainRich(node).trim() ? [plainRich(node).trim()] : [];
  }
  return (block.content ?? []).flatMap((node) => render(node));
}

function textSections(r: Resume, headings: boolean) {
  const out: string[] = [];
  for (const key of outlineKeys(r)) {
    const block: string[] = [];
    let label = r.document?.sectionLabels[key as SectionKey] || SECTION_LABELS[key as SectionKey] || "Additional";
    if (key === "summary") block.push(r.summary);
    if (key === "experience") r.experience.forEach((e) => {
      block.push([e.role, e.company, e.location].filter(Boolean).join(" · "), fmtRange(e.start, e.end, e.current));
      block.push(...listText(r, blockKey(key, e.id, "bullets"), e.bullets), "");
    });
    if (key === "education") r.education.forEach((e) => {
      block.push([e.degree, e.school, e.location].filter(Boolean).join(" · "), fmtRange(e.start, e.end), e.details, "");
    });
    if (key === "skills") block.push(r.document?.blocks.skills ? plainRich(r.document.blocks.skills) : r.skills.join(", "));
    if (key === "projects") r.projects.forEach((p) => {
      block.push([p.name, p.link].filter(Boolean).join(" · "), ...listText(r, blockKey(key, p.id, "bullets"), p.bullets), "");
    });
    if (key === "certifications") r.certifications.forEach((c) => block.push([c.name, c.issuer, fmtDate(c.date)].filter(Boolean).join(" · ")));
    if (key === "achievements") block.push(...listText(r, key, r.achievements));
    if (key.startsWith("custom/")) {
      const custom = r.custom.find((entry) => blockKey("custom", entry.id) === key);
      if (custom) { label = custom.title; block.push(...listText(r, `${key}/items`, custom.items)); }
    }
    if (block.some((line) => line.trim())) out.push("", ...(headings ? [label.toUpperCase()] : []), ...block);
  }
  return out;
}

export function resumeText(r: Resume): string {
  return [r.personal.title, ...textSections(r, false)].filter(Boolean).join("\n");
}

export function toPlainText(r: Resume): string {
  const header = [r.personal.fullName, r.personal.title, contactLine(r).join(" | ")].filter(Boolean);
  return [...header, ...textSections(r, true)].join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
