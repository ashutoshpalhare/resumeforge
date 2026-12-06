import { useEffect, useRef } from "react";
import { Extension } from "@tiptap/core";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { RichDocumentNode } from "@/lib/resume/types";

const ResumeFontSize = Extension.create({
  name: "resumeFontSize",
  addGlobalAttributes() {
    return [{
      types: ["textStyle"],
      attributes: {
        fontSize: {
          default: null,
          parseHTML: (element) => element.style.fontSize || null,
          renderHTML: (attributes) => typeof attributes.fontSize === "string" ? { style: `font-size: ${attributes.fontSize}` } : {},
        },
      },
    }];
  },
});

const ResumeParagraphStyle = Extension.create({
  name: "resumeParagraphStyle",
  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading"],
      attributes: {
        lineHeight: {
          default: null,
          parseHTML: (element) => element.style.lineHeight || null,
          renderHTML: (attributes) => typeof attributes.lineHeight === "string" ? { style: `line-height: ${attributes.lineHeight}` } : {},
        },
        paragraphSpacing: {
          default: null,
          parseHTML: (element) => element.style.marginBottom || null,
          renderHTML: (attributes) => typeof attributes.paragraphSpacing === "string" ? { style: `margin-bottom: ${attributes.paragraphSpacing}` } : {},
        },
      },
    }];
  },
});

const extensions = [
  StarterKit.configure({ blockquote: false, codeBlock: false, horizontalRule: false }),
  TextStyle,
  Color.configure({ types: ["textStyle"] }),
  FontFamily.configure({ types: ["textStyle"] }),
  TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right", "justify"] }),
  ResumeFontSize,
  ResumeParagraphStyle,
];

function plainTextDocument(value: string): RichDocumentNode {
  const paragraphs = value.split("\n").map((line) => ({
    type: "paragraph",
    ...(line ? { content: [{ type: "text", text: line }] } : {}),
  }));
  return { type: "doc", content: paragraphs.length ? paragraphs : [{ type: "paragraph" }] };
}

export function RichTextBlock({
  label,
  value,
  content,
  onChange,
  onActivate,
  className,
  editable = true,
}: {
  label: string;
  value: string;
  content?: RichDocumentNode;
  onChange: (value: string, content: RichDocumentNode) => void;
  onActivate: (editor: Editor) => void;
  className?: string;
  editable?: boolean;
}) {
  const latestValue = useRef(value);
  const editor = useEditor({
    extensions,
    content: content ?? plainTextDocument(value),
    editable,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        "aria-label": label,
        class: className ?? "outline-none focus-visible:outline-none",
        "data-resume-editor": "true",
        spellcheck: "true",
      },
    },
    onFocus: ({ editor: active }) => onActivate(active),
    onUpdate: ({ editor: updated }) => {
      const nextValue = updated.getText({ blockSeparator: "\n" });
      latestValue.current = nextValue;
      onChange(nextValue, updated.getJSON() as unknown as RichDocumentNode);
    },
  });

  useEffect(() => {
    if (!editor || latestValue.current === value) return;
    const currentText = editor.getText({ blockSeparator: "\n" });
    if (currentText !== value) editor.commands.setContent(content ?? plainTextDocument(value), { emitUpdate: false });
    latestValue.current = value;
  }, [content, editor, value]);

  if (!editor) return <span aria-label={label}>{value}</span>;
  return <EditorContent editor={editor} />;
}