import { Extension, Node, type Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { ALLOWED_LINE_HEIGHTS, ALLOWED_PARAGRAPH_SPACING, safeHref } from "@/lib/resume/document";

import { EditorIntegrity } from "./editor-integrity";

const ResumeRoot = Node.create({ name: "doc", topNode: true, content: "resumeGroup+" });

const ResumeGroup = Node.create({
  name: "resumeGroup",
  content: "(resumeField|resumeGroup)+",
  defining: true,
  isolating: true,
  addAttributes() { return { kind: { default: "section", rendered: false }, key: { default: "", rendered: false }, inactive: { default: false, rendered: false } }; },
  renderHTML({ node }) {
    const { kind, key, inactive } = node.attrs;
    const tag = kind === "header" ? "header" : kind === "section" ? "section" : "div";
    return [tag, { "data-group": kind, ...(key ? { "data-group-key": key } : {}), ...(inactive ? { hidden: "hidden" } : {}) }, 0];
  },
});

const ResumeField = Node.create({
  name: "resumeField",
  content: "block+",
  defining: true,
  isolating: true,
  addAttributes() { return { kind: { default: "body", rendered: false }, key: { default: "", rendered: false }, label: { default: "", rendered: false } }; },
  renderHTML({ node }) {
    const { key, kind } = node.attrs;
    return ["div", { "data-field": kind, "data-field-key": key, ...(kind === "name" || kind === "heading" ? { role: "heading", "aria-level": kind === "name" ? "1" : "2" } : {}) }, 0];
  },
});

const ParagraphStyle = Extension.create({
  name: "resumeParagraphStyle",
  addGlobalAttributes() {
    return [{ types: ["paragraph", "heading"], attributes: {
      lineHeight: {
        default: null,
        parseHTML: (el: HTMLElement) => ALLOWED_LINE_HEIGHTS.has(el.style.lineHeight) ? el.style.lineHeight : null,
        renderHTML: (attrs: Record<string, string>) => ALLOWED_LINE_HEIGHTS.has(attrs.lineHeight) ? { style: `line-height: ${attrs.lineHeight}` } : {},
      },
      paragraphSpacing: {
        default: null,
        parseHTML: (el: HTMLElement) => ALLOWED_PARAGRAPH_SPACING.has(el.style.marginBottom) ? el.style.marginBottom : null,
        renderHTML: (attrs: Record<string, string>) => ALLOWED_PARAGRAPH_SPACING.has(attrs.paragraphSpacing) ? { style: `margin-bottom: ${attrs.paragraphSpacing}` } : {},
      },
    } }];
  },
});

const StudioPlaceholders = Extension.create({
  name: "studioPlaceholders",
  addProseMirrorPlugins() {
    return [new Plugin({ props: { decorations(state) {
      const places: Decoration[] = [];
      state.doc.descendants((node, pos) => {
        if (node.attrs.inactive) return false;
        if (node.type.name !== "resumeField" || !!node.textContent || !node.attrs.label) return;
        let first = true;
        node.descendants((child, childPos) => {
          if (first && child.isTextblock) {
            first = false;
            const from = pos + 1 + childPos;
            places.push(Decoration.node(from, from + child.nodeSize, { "data-placeholder": node.attrs.label }));
          }
          return first;
        });
        return false;
      });
      return DecorationSet.create(state.doc, places);
    } } })];
  },
});

export const resumeExtensions = [
  StarterKit.configure({
    document: false, blockquote: false, codeBlock: false, code: false, horizontalRule: false,
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, autolink: true, defaultProtocol: "https", isAllowedUri: (url) => !!safeHref(url) },
    undoRedo: { depth: 120 },
  }),
  ResumeRoot, ResumeGroup, ResumeField, TextStyle, Color, FontFamily, FontSize,
  TextAlign.configure({ types: ["paragraph", "heading"] }), ParagraphStyle, StudioPlaceholders, EditorIntegrity,
];

export function activeSection(editor: Editor) {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === "resumeGroup" && ["header", "section"].includes(node.attrs.kind)) return node.attrs.key as string;
  }
  return "contact";
}

export function focusDocument(editor: Editor, key: string, mode: "group" | "field" = "group") {
  let target: number | undefined;
  const attr = mode === "group" ? "resumeGroup" : "resumeField";
  editor.state.doc.descendants((node, position) => {
    if (node.attrs.inactive || target !== undefined) return false;
    if (node.type.name === attr && node.attrs.key === key) {
      node.descendants((child, childPosition) => {
        if (target === undefined && child.isTextblock) target = position + childPosition + 2;
        return target === undefined;
      });
      return false;
    }
  });
  if (target === undefined) return;
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, target)).scrollIntoView());
  editor.view.focus();
}
