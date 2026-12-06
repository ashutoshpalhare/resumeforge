import { DOMSerializer, type Node as ProseMirrorNode, type Schema } from "@tiptap/pm/model";
import type { ResumePageSize, TemplateId } from "@/lib/resume/types";

export const PAGE_SPECS = {
  letter: { label: "US Letter", dimensions: "8.5 × 11 in", width: 8.5 * 96, height: 11 * 96, print: "letter" },
  a4: { label: "A4", dimensions: "210 × 297 mm", width: 210 * 96 / 25.4, height: 297 * 96 / 25.4, print: "A4" },
} as const;

function documentDom(schema: Schema, node: ProseMirrorNode, owner: Document) {
  const root = owner.createElement("div");
  root.append(DOMSerializer.fromSchema(schema).serializeFragment(node.content, { document: owner }));
  root.querySelectorAll("[hidden]").forEach((node) => node.remove());
  root.querySelectorAll("li").forEach((item) => { if (!item.textContent?.trim()) item.remove(); });
  root.querySelectorAll("ol:empty, ul:empty").forEach((list) => list.remove());
  // Empty editor fields have no printed placeholder, marker, or spacing.
  Array.from(root.querySelectorAll<HTMLElement>("[data-group], [data-field]")).reverse().forEach((node) => {
    if (!node.textContent?.trim()) node.remove();
  });
  return root;
}

export function documentMarkup(schema: Schema, node: ProseMirrorNode, owner: Document = document) {
  return documentDom(schema, node, owner).innerHTML;
}

interface Unit { element: HTMLElement; path: HTMLElement[]; group: HTMLElement | undefined; keepNext: boolean }
interface MeasuredPage { sheet: HTMLElement; content: HTMLElement; wrappers: Map<HTMLElement, HTMLElement>; count: number }

function breakUnits(root: HTMLElement): Unit[] {
  const units: Unit[] = [];
  function visit(element: HTMLElement, path: HTMLElement[], group?: HTMLElement) {
    const { group: kind, field } = element.dataset;
    const isSection = kind === "section";
    if (isSection || kind === "entry" || field === "body" || field === "optional" || element.matches("ul, ol")) {
      for (const child of Array.from(element.children)) visit(child as HTMLElement, [...path, element], isSection ? element : group);
    } else {
      units.push({ element, path, group, keepNext: field === "heading" || kind === "entry-head" });
    }
  }
  for (const child of Array.from(root.children)) visit(child as HTMLElement, []);
  return units;
}

function staysWith(first: Unit, second: Unit | undefined) {
  if (!first.keepNext || !second || first.group !== second.group) return false;
  if (first.element.dataset.field === "heading") return true;
  const entry = first.path.find((element) => element.dataset.group === "entry");
  return !!entry && second.path.includes(entry);
}

function measureSheet(owner: Document, parent: HTMLElement, template: TemplateId, size: ResumePageSize): MeasuredPage {
  const sheet = owner.createElement("article");
  sheet.className = `resume-sheet resume-template-${template}`;
  sheet.style.setProperty("--page-w", `${PAGE_SPECS[size].width}px`);
  sheet.style.setProperty("--page-h", `${PAGE_SPECS[size].height}px`);
  const content = owner.createElement("div");
  content.className = "resume-content";
  sheet.append(content);
  parent.append(sheet);
  return { sheet, content, wrappers: new Map(), count: 0 };
}

function mount(page: MeasuredPage, unit: Unit, fragment?: HTMLElement) {
  let parent = page.content;
  const newWrappers: HTMLElement[] = [];
  for (const original of unit.path) {
    let wrapper = page.wrappers.get(original);
    if (!wrapper || !wrapper.isConnected) {
      wrapper = original.cloneNode(false) as HTMLElement;
      if (original.tagName === "OL" && unit.element.tagName === "LI") {
        const offset = Array.from(original.children).indexOf(unit.element);
        const start = Number(original.getAttribute("start") || 1);
        if (offset >= 0) wrapper.setAttribute("start", String(start + offset));
      }
      page.wrappers.set(original, wrapper);
      parent.append(wrapper);
      newWrappers.push(wrapper);
    }
    parent = wrapper;
  }
  const piece = fragment ?? unit.element.cloneNode(true) as HTMLElement;
  parent.append(piece);
  return () => { piece.remove(); newWrappers.reverse().forEach((wrapper) => wrapper.remove()); };
}

function fits(page: MeasuredPage, size: ResumePageSize) {
  const bounds = page.content.getBoundingClientRect();
  const padding = parseFloat(getComputedStyle(page.sheet).paddingBottom) || 0;
  return bounds.bottom <= page.sheet.getBoundingClientRect().top + PAGE_SPECS[size].height - padding - 1;
}

function fragmenter(element: HTMLElement) {
  const owner = element.ownerDocument;
  const walker = owner.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const points: { node: Node; start: number; end: number; text: boolean }[] = [];
  let flat = "";
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const value = node.nodeType === Node.TEXT_NODE ? node.nodeValue ?? "" : (node as Element).tagName === "BR" ? "\n" : "";
    if (!value) continue;
    points.push({ node, start: flat.length, end: flat.length + value.length, text: node.nodeType === Node.TEXT_NODE });
    flat += value;
  }
  function slice(start: number, end: number) {
    const range = owner.createRange();
    range.selectNodeContents(element);
    if (start > 0) {
      const point = points.find((point) => point.end > start);
      if (point?.text) range.setStart(point.node, start - point.start);
      else if (point) range.setStartBefore(point.node);
    }
    if (end < flat.length) {
      const point = points.find((point) => point.end >= end);
      if (point?.text) range.setEnd(point.node, end - point.start);
      else if (point) range.setEndAfter(point.node);
    }
    const part = element.cloneNode(false) as HTMLElement;
    part.append(range.cloneContents());
    if (start > 0) part.dataset.continuation = "true";
    return part;
  }
  return { flat, slice };
}

function splitBoundary(text: string, start: number, end: number) {
  if (end >= text.length) return text.length;
  if (/[\uD800-\uDBFF]/.test(text[end - 1] ?? "")) end -= 1;
  for (let index = end; index > Math.max(start + 1, end - 48); index -= 1) {
    if (/\s/.test(text[index - 1])) return index;
  }
  return Math.max(start + (text.codePointAt(start)! > 0xffff ? 2 : 1), end);
}

/** Clone the editor's schema-rendered DOM into physical pages without mutating its document or selection. */
export function paginateResume(schema: Schema, doc: ProseMirrorNode, template: TemplateId, size: ResumePageSize, owner: Document = document): string[] {
  const source = documentDom(schema, doc, owner);
  const units = breakUnits(source);
  const host = owner.createElement("div");
  host.className = "resume-measure";
  host.setAttribute("aria-hidden", "true");
  owner.body.append(host);
  const output: string[] = [];
  let page = measureSheet(owner, host, template, size);
  function nextPage() {
    if (page.count) output.push(page.content.innerHTML);
    page.sheet.remove();
    page = measureSheet(owner, host, template, size);
  }
  try {
    for (let index = 0; index < units.length; index += 1) {
      const unit = units[index];
      if (page.count && staysWith(unit, units[index + 1])) {
        const probes = [mount(page, unit)];
        let last = index;
        while (staysWith(units[last], units[last + 1])) {
          const next = units[++last];
          const { flat, slice } = fragmenter(next.element);
          const fragment = !next.keepNext && flat.length > 120 ? slice(0, splitBoundary(flat, 0, 120)) : undefined;
          probes.push(mount(page, next, fragment));
        }
        const groupFits = fits(page, size);
        probes.reverse().forEach((rollback) => rollback());
        if (!groupFits) nextPage();
      }
      let rollback = mount(page, unit);
      if (fits(page, size)) { page.count += 1; continue; }
      rollback();
      const { flat, slice } = fragmenter(unit.element);
      if (page.count && (flat.length < 260 || unit.keepNext || unit.element.dataset.group === "header")) {
        nextPage();
        rollback = mount(page, unit);
        if (fits(page, size)) { page.count += 1; continue; }
        rollback();
      }
      if (!flat.length) continue;
      let start = 0;
      while (start < flat.length) {
        let low = start + 1;
        let high = flat.length;
        let best = start;
        while (low <= high) {
          const mid = (low + high) >> 1;
          const undo = mount(page, unit, slice(start, mid));
          const accepted = fits(page, size);
          undo();
          if (accepted) { best = mid; low = mid + 1; }
          else high = mid - 1;
        }
        if (page.count && best < Math.min(flat.length, start + 85)) { nextPage(); continue; }
        const cut = splitBoundary(flat, start, best);
        // A text run may be longer than a page; slicing retains its original marks.
        mount(page, unit, slice(start, cut));
        page.count += 1;
        start = cut;
        if (start < flat.length) nextPage();
      }
    }
    if (page.count || output.length === 0) output.push(page.content.innerHTML);
    return output;
  } finally { host.remove(); }
}

export function installPrintPages(pages: string[], template: TemplateId, size: ResumePageSize, owner: Document = document) {
  let output = owner.getElementById("resume-print-output");
  if (!output) { output = owner.createElement("div"); output.id = "resume-print-output"; owner.body.append(output); }
  output.setAttribute("aria-hidden", "true");
  output.style.setProperty("--page-w", `${PAGE_SPECS[size].width}px`);
  output.style.setProperty("--page-h", `${PAGE_SPECS[size].height}px`);
  output.replaceChildren(...pages.map((html) => {
    const sheet = owner.createElement("article");
    sheet.className = `resume-sheet resume-template-${template}`;
    const content = owner.createElement("div");
    content.className = "resume-content";
    content.innerHTML = html;
    sheet.append(content);
    return sheet;
  }));
  let style = owner.getElementById("resume-print-rules");
  if (!style) { style = owner.createElement("style"); style.id = "resume-print-rules"; owner.head.append(style); }
  style.textContent = `@page { size: ${PAGE_SPECS[size].print}; margin: 0; }`;
}
