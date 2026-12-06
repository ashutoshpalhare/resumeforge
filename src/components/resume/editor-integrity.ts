import { Extension } from "@tiptap/core";
import { DOMSerializer, Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, Selection, type EditorState } from "@tiptap/pm/state";

function visibleFragment(fragment: Fragment): Fragment {
  const children: PMNode[] = [];
  let changed = false;
  fragment.forEach((node) => {
    if (node.attrs.inactive) { changed = true; return; }
    const content = node.childCount ? visibleFragment(node.content) : node.content;
    if (content !== node.content) { changed = true; children.push(node.copy(content)); }
    else children.push(node);
  });
  return changed ? Fragment.fromArray(children) : fragment;
}

function visibleCopy(slice: Slice) {
  const content = visibleFragment(slice.content);
  if (content === slice.content) return slice;
  const open = Slice.maxOpen(content, false);
  return new Slice(content, Math.min(slice.openStart, open.openStart), Math.min(slice.openEnd, open.openEnd));
}

function clearCrossFieldSelection(state: EditorState, from = state.selection.from, to = state.selection.to) {
  if (from === to) return null;
  const fields: { start: number; end: number; innerStart: number; innerEnd: number }[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.attrs.inactive) return false;
    if (node.type.name !== "resumeField") return;
    const innerStart = pos + 1;
    const innerEnd = pos + node.nodeSize - 1;
    const start = Math.max(from, innerStart);
    const end = Math.min(to, innerEnd);
    if (start < end) fields.push({ start, end, innerStart, innerEnd });
    return false;
  });
  if (fields.length < 2) return null;
  const tr = state.tr;
  for (const field of [...fields].reverse()) {
    if (field.innerStart === field.start && field.innerEnd === field.end) {
      tr.replaceWith(field.start, field.end, state.schema.nodes.paragraph.create());
    } else tr.delete(field.start, field.end);
  }
  const position = Math.min(fields[0].start, tr.doc.content.size);
  tr.setSelection(Selection.near(tr.doc.resolve(position), 1));
  return tr;
}

/** Protect semantic field boundaries during selection edits, and keep archived sections off the clipboard. */
export const EditorIntegrity = Extension.create({
  name: "resumeEditorIntegrity",
  priority: 1000,
  addProseMirrorPlugins() {
    return [new Plugin({ props: {
      transformCopied: visibleCopy,
      clipboardTextSerializer: (slice) => slice.content.textBetween(0, slice.content.size, "\n").replace(/\n{3,}/g, "\n\n").trim(),
      handleKeyDown(view, event) {
        if (!["Delete", "Backspace"].includes(event.key)) return false;
        const tr = clearCrossFieldSelection(view.state);
        if (!tr) return false;
        view.dispatch(tr.scrollIntoView());
        return true;
      },
      handleTextInput(view, from, to, text) {
        const tr = clearCrossFieldSelection(view.state, from, to);
        if (!tr) return false;
        view.dispatch(tr.insertText(text).scrollIntoView());
        return true;
      },
      handlePaste(view, _event, slice) {
        const tr = clearCrossFieldSelection(view.state);
        if (!tr) return false;
        view.dispatch(tr.replaceSelection(slice).setMeta("paste", true).setMeta("uiEvent", "paste").scrollIntoView());
        return true;
      },
      handleDOMEvents: { cut(view, event) {
        const tr = clearCrossFieldSelection(view.state);
        if (!tr || !event.clipboardData) return false;
        const slice = visibleCopy(view.state.selection.content());
        const owner = view.dom.ownerDocument;
        const wrapper = owner.createElement("div");
        wrapper.append(DOMSerializer.fromSchema(view.state.schema).serializeFragment(slice.content, { document: owner }));
        event.clipboardData.setData("text/html", wrapper.innerHTML);
        event.clipboardData.setData("text/plain", slice.content.textBetween(0, slice.content.size, "\n\n"));
        event.preventDefault();
        view.dispatch(tr.setMeta("uiEvent", "cut").scrollIntoView());
        return true;
      } },
    } })];
  },
});
