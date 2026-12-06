import { blockKey, ensureDocument } from "./document";
import { buildStudioDocument, outlineKeys, plainRich } from "./studio-document";
import type { Resume, RichDocumentNode } from "./types";

// Local, conservative edits. Never promote participation to ownership or add facts.
const OPENERS: [RegExp, string][] = [
  [/^worked on\s+/i, "Contributed to "],
  [/^helped (to )?write\s+/i, "Helped draft "],
  [/^assisted (with|in)\s+/i, "Supported "],
  [/^was involved in\s+/i, "Contributed to "],
  [/^was responsible for\s+/i, "Responsible for "],
];

export function rewriteBullet(before: string) {
  for (const [pattern, substitute] of OPENERS) if (pattern.test(before)) return before.replace(pattern, substitute);
  return before;
}

export function rewriteSummary(resume: Resume) {
  return resume.summary.replace(/(^|[.!?]\s+)worked on\s+/gi, "$1Contributed to ")
    .replace(/(^|[.!?]\s+)was responsible for\s+/gi, "$1Responsible for ");
}

export interface RewriteProposal { id: string; kind: "summary" | "bullet"; label: string; before: string; after: string; expId?: string; index?: number }

export function proposals(resume: Resume): RewriteProposal[] {
  const visible = outlineKeys(resume);
  const result: RewriteProposal[] = [];
  const summary = rewriteSummary(resume);
  if (visible.includes("summary") && summary !== resume.summary) result.push({ id: "summary", kind: "summary", label: "Professional summary", before: resume.summary, after: summary });
  if (visible.includes("experience")) resume.experience.forEach((entry) => entry.bullets.forEach((before, index) => {
    const after = rewriteBullet(before);
    if (after !== before) result.push({ id: `${entry.id}-${index}`, kind: "bullet", label: [entry.role, entry.company].filter(Boolean).join(" · ") || "Experience bullet", before, after, expId: entry.id, index });
  }));
  return result;
}

function replaceText(node: RichDocumentNode, before: string, after: string): RichDocumentNode {
  // Preserve marks on the unchanged prefix/suffix and inherit marks at the edit.
  const raw = plainRich(node);
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
  let suffix = 0;
  while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix += 1;
  const left = raw.length - raw.trimStart().length + prefix;
  const right = left + before.length - prefix - suffix;
  const replacement = after.slice(prefix, after.length - suffix);
  let offset = 0;
  let inserted = false;
  const walk = (item: RichDocumentNode): RichDocumentNode | null => {
    const start = offset;
    if (item.type === "text") {
      const value = item.text ?? "";
      offset += value.length;
      if (offset < left || start >= right && inserted) return item;
      if (start > right || offset < left) return item;
      const change = value.slice(0, Math.max(0, left - start)) + (!inserted ? replacement : "") + value.slice(Math.min(value.length, Math.max(0, right - start)));
      inserted = true;
      return change ? { ...item, text: change } : null;
    }
    if (item.type === "hardBreak") { offset += 1; return start >= left && start < right ? null : item; }
    const inline = item.type === "paragraph" || item.type === "heading";
    const content: RichDocumentNode[] = [];
    (item.content ?? []).forEach((child, index) => {
      if (index && !inline) offset += 1;
      const updated = walk(child);
      if (updated) content.push(updated);
    });
    return { ...item, content };
  };
  return walk(node) ?? node;
}

export function applyProposal(resume: Resume, proposal: RewriteProposal): Resume {
  const { expId, index, before, after } = proposal;
  if (proposal.kind === "summary" ? resume.summary !== before : !expId || index === undefined || resume.experience.find((e) => e.id === expId)?.bullets[index] !== before) return resume;
  const document = ensureDocument(resume);
  const key = proposal.kind === "summary" ? "summary" : blockKey("experience", expId!, "bullets");
  let field: RichDocumentNode | undefined;
  function find(node: RichDocumentNode) {
    if (node.type === "resumeField" && node.attrs?.key === key) field = node;
    else node.content?.forEach(find);
  }
  find(buildStudioDocument(resume));
  if (!field) return resume;
  let content = field.content ?? [];
  if (proposal.kind === "summary") {
    // Optimize one existing paragraph at a time, preserving paragraph structure.
    content = content.map((part) => {
      const value = plainRich(part).trim();
      const changed = rewriteSummary({ ...resume, summary: value });
      return value === changed ? part : replaceText(part, value, changed);
    });
  } else {
    let i = 0;
    const match = (node: RichDocumentNode) => plainRich(node).trim() && i++ === index ? replaceText(node, before, after) : node;
    content = content.map((part) => part.type.endsWith("List") ? { ...part, content: (part.content ?? []).map(match) } : match(part));
  }
  const next = { ...resume, document: { ...document, blocks: { ...document.blocks, [key]: { type: "doc", content } } } };
  return proposal.kind === "summary" ? { ...next, summary: after } : { ...next, experience: next.experience.map((e) => e.id !== expId ? e : { ...e, bullets: e.bullets.map((b, i) => i === index ? after : b) }) };
}
