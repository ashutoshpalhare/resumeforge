"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, ChevronDown, Eraser, Italic, Link2, List, ListOrdered, MoreHorizontal, Redo2, Strikethrough, Underline, Undo2 } from "lucide-react";
import { ALLOWED_FONTS, ALLOWED_LINE_HEIGHTS, ALLOWED_PARAGRAPH_SPACING, ALLOWED_SIZES } from "@/lib/resume/document";
import { IconButton, Popover, SelectControl } from "./controls";

const COLOR_OPTIONS = [
  ["Ink", "#1f2334"], ["Gray", "#576172"], ["Purple", "#6041b1"], ["Blue", "#245f9e"],
  ["Teal", "#08796c"], ["Green", "#3f6f39"], ["Wine", "#983747"], ["Clay", "#9c5a37"],
] as const;
const ALIGNMENTS = [["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight], ["justify", AlignJustify]] as const;
const fontLabel = (family: string) => family.split(",")[0].replaceAll('"', "").replace(" Variable", "");
const preserve = (e: React.MouseEvent) => e.preventDefault();

export function Toolbar({ editor, openLink }: { editor: Editor | null; openLink: () => void }) {
  const state = useEditorState({ editor, selector: ({ editor }) => {
    if (!editor) return null;
    const attrs = editor.getAttributes("textStyle");
    const paragraph = editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph");
    return {
      bold: editor.isActive("bold"), italic: editor.isActive("italic"), underline: editor.isActive("underline"), strike: editor.isActive("strike"),
      bullet: editor.isActive("bulletList"), ordered: editor.isActive("orderedList"), link: editor.isActive("link"),
      undo: editor.can().undo(), redo: editor.can().redo(), font: attrs.fontFamily as string | undefined, size: attrs.fontSize as string | undefined, color: attrs.color as string | undefined,
      align: paragraph.textAlign ?? "left", height: paragraph.lineHeight ?? "", spacing: paragraph.paragraphSpacing ?? "",
    };
  } });
  const chain = () => editor?.chain().focus();
  const AlignmentIcon = ALIGNMENTS.find(([id]) => id === state?.align)?.[1] ?? AlignLeft;
  return <div className="format-toolbar" role="group" aria-label="Text formatting">
    <div className="tool-group">
      <IconButton label="Undo (Ctrl/⌘ Z)" disabled={!state?.undo} onMouseDown={preserve} onClick={() => chain()?.undo().run()}><Undo2 size={17} /></IconButton>
      <IconButton label="Redo (Ctrl/⌘ Shift Z)" disabled={!state?.redo} onMouseDown={preserve} onClick={() => chain()?.redo().run()}><Redo2 size={17} /></IconButton>
    </div>
    <span className="tool-divider" />
    <div className="tool-group">
      <SelectControl className="font-select" label="Font family" value={state?.font ?? ""} disabled={!editor} onChange={(v) => v ? chain()?.setFontFamily(v).run() : chain()?.unsetFontFamily().run()}>
        <option value="">Template font</option>{state?.font && !ALLOWED_FONTS.has(state.font) && <option value={state.font}>{fontLabel(state.font)}</option>}{[...ALLOWED_FONTS].map((font) => <option key={font} value={font}>{fontLabel(font)}</option>)}
      </SelectControl>
      <SelectControl className="size-select" label="Font size" value={state?.size ?? ""} disabled={!editor} onChange={(v) => v ? chain()?.setFontSize(v).run() : chain()?.unsetFontSize().run()}>
        <option value="">Auto</option>{state?.size && !ALLOWED_SIZES.has(state.size) && <option value={state.size}>{state.size}</option>}{[...ALLOWED_SIZES].map((size) => <option key={size} value={size}>{size}</option>)}
      </SelectControl>
    </div>
    <span className="tool-divider" />
    <div className="tool-group">
      <IconButton label="Bold" disabled={!editor} aria-pressed={!!state?.bold} onMouseDown={preserve} onClick={() => chain()?.toggleBold().run()}><Bold size={17} /></IconButton>
      <IconButton label="Italic" disabled={!editor} aria-pressed={!!state?.italic} onMouseDown={preserve} onClick={() => chain()?.toggleItalic().run()}><Italic size={17} /></IconButton>
      <IconButton label="Underline" disabled={!editor} aria-pressed={!!state?.underline} onMouseDown={preserve} onClick={() => chain()?.toggleUnderline().run()}><Underline size={17} /></IconButton>
      <IconButton label="Strikethrough" disabled={!editor} aria-pressed={!!state?.strike} onMouseDown={preserve} onClick={() => chain()?.toggleStrike().run()}><Strikethrough size={16} /></IconButton>
      <Popover label="Text color" disabled={!editor} className="icon-button color-trigger" trigger={<span aria-hidden="true">A<i style={{ background: state?.color || "var(--accent)" }} /></span>}>
        {(close) => <div className="color-menu"><p className="menu-label">Text color</p><div className="swatches">{COLOR_OPTIONS.map(([name, color]) => <button key={color} type="button" aria-label={`${name} text`} title={name} className="swatch" style={{ background: color }} onClick={() => { chain()?.setColor(color).run(); close(); }} />)}</div><label className="custom-color"><input type="color" aria-label="Custom text color" value={state?.color?.startsWith("#") ? state.color : "#222436"} onChange={(e) => editor?.commands.setColor(e.target.value)} /> Custom color</label><button className="menu-row" onClick={() => { chain()?.unsetColor().run(); close(); }}>Use template color</button></div>}
      </Popover>
    </div>
    <span className="tool-divider" />
    <div className="tool-group">
      <Popover label="Text alignment" disabled={!editor} className="icon-button tool-split" trigger={<><AlignmentIcon size={17} /><ChevronDown size={11} /></>}>
        {(close) => <>{ALIGNMENTS.map(([align, Icon]) => <button key={align} type="button" className="menu-row" aria-pressed={state?.align === align} onClick={() => { chain()?.setTextAlign(align).run(); close(); }}><Icon size={16} />{align === "justify" ? "Justify" : `Align ${align}`}</button>)}</>}
      </Popover>
      <IconButton label="Bulleted list" disabled={!editor} aria-pressed={!!state?.bullet} onMouseDown={preserve} onClick={() => chain()?.toggleBulletList().run()}><List size={18} /></IconButton>
      <IconButton label="Numbered list" disabled={!editor} aria-pressed={!!state?.ordered} onMouseDown={preserve} onClick={() => chain()?.toggleOrderedList().run()}><ListOrdered size={18} /></IconButton>
      <IconButton label="Insert or edit link" disabled={!editor} aria-pressed={!!state?.link} onMouseDown={preserve} onClick={openLink}><Link2 size={17} /></IconButton>
    </div>
    <span className="tool-divider" />
    <Popover label="Spacing and more formatting" align="end" disabled={!editor} className="icon-button" trigger={<MoreHorizontal size={18} />}>
      {(close) => <div className="spacing-menu"><p className="menu-label">Paragraph formatting</p>
        <div className="spacing-row"><span>Line spacing</span><SelectControl label="Line spacing" value={state?.height ?? ""} onChange={(v) => chain()?.updateAttributes("paragraph", { lineHeight: v || null }).updateAttributes("heading", { lineHeight: v || null }).run()}><option value="">Template</option>{[...ALLOWED_LINE_HEIGHTS].map((x) => <option key={x}>{x}</option>)}</SelectControl></div>
        <div className="spacing-row"><span>Space after</span><SelectControl label="Paragraph spacing" value={state?.spacing ?? ""} onChange={(v) => chain()?.updateAttributes("paragraph", { paragraphSpacing: v || null }).updateAttributes("heading", { paragraphSpacing: v || null }).run()}><option value="">Template</option>{[...ALLOWED_PARAGRAPH_SPACING].map((x) => <option key={x}>{x}</option>)}</SelectControl></div>
        <div className="menu-divider" /><button type="button" className="menu-row" onClick={() => { chain()?.unsetAllMarks().unsetTextAlign().updateAttributes("paragraph", { lineHeight: null, paragraphSpacing: null }).updateAttributes("heading", { lineHeight: null, paragraphSpacing: null }).run(); close(); }}><Eraser size={16} /> Clear formatting</button>
      </div>}
    </Popover>
  </div>;
}
