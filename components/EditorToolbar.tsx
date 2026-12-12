"use client";

import { Editor } from "@tiptap/react";

interface Props {
  editor: Editor | null;
}

export default function EditorToolbar({ editor }: Props) {
  if (!editor) return null;

  const buttonClass = (active = false, disabled = false) =>
    `
      flex h-9 min-w-9 items-center justify-center rounded-md px-2
      text-sm font-medium transition font-[family-name:var(--font-body)]
      ${
        active
          ? "bg-brand-100 text-brand-800"
          : "text-ink-900 hover:bg-cream-hover"
      }
      ${disabled ? "cursor-not-allowed opacity-30" : ""}
    `;

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-border bg-cream-card px-3 py-2">

      {/* Undo */}
      <button
        type="button"
        title="Undo"
        disabled={!editor.can().undo()}
        onClick={() => editor.chain().focus().undo().run()}
        className={buttonClass(false, !editor.can().undo())}
      >
        ↶
      </button>

      {/* Redo */}
      <button
        type="button"
        title="Redo"
        disabled={!editor.can().redo()}
        onClick={() => editor.chain().focus().redo().run()}
        className={buttonClass(false, !editor.can().redo())}
      >
        ↷
      </button>

      <div className="mx-1 h-6 w-px bg-border" />

      {/* Text style */}
      <select
        value={
          editor.isActive("heading", { level: 1 })
            ? "h1"
            : editor.isActive("heading", { level: 2 })
            ? "h2"
            : "paragraph"
        }
        onChange={(e) => {
          const value = e.target.value;

          if (value === "paragraph") {
            editor.chain().focus().setParagraph().run();
          }

          if (value === "h1") {
            editor.chain().focus().setHeading({ level: 1 }).run();
          }

          if (value === "h2") {
            editor.chain().focus().setHeading({ level: 2 }).run();
          }
        }}
        className="h-9 rounded-md border-none bg-transparent px-2 text-sm font-medium text-ink-900 outline-none focus-visible:ring-2 focus-visible:ring-brand-900/40 hover:bg-cream-hover font-[family-name:var(--font-body)]"
      >
        <option value="paragraph">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
      </select>

      <div className="mx-1 h-6 w-px bg-border" />

      {/* Bold */}
      <button
        type="button"
        title="Bold"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={buttonClass(editor.isActive("bold"))}
      >
        <strong>B</strong>
      </button>

      {/* Italic */}
      <button
        type="button"
        title="Italic"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={buttonClass(editor.isActive("italic"))}
      >
        <em>I</em>
      </button>

      {/* Underline */}
      <button
        type="button"
        title="Underline"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={buttonClass(editor.isActive("underline"))}
      >
        <span className="underline">U</span>
      </button>

      <div className="mx-1 h-6 w-px bg-border" />

      {/* Align left */}
      <button
        type="button"
        title="Align left"
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        className={buttonClass(editor.isActive({ textAlign: "left" }))}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <line x1="2" y1="4" x2="14" y2="4" />
          <line x1="2" y1="8" x2="10" y2="8" />
          <line x1="2" y1="12" x2="12" y2="12" />
        </svg>
      </button>

      {/* Align center */}
      <button
        type="button"
        title="Align center"
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        className={buttonClass(editor.isActive({ textAlign: "center" }))}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <line x1="2" y1="4" x2="14" y2="4" />
          <line x1="4" y1="8" x2="12" y2="8" />
          <line x1="3" y1="12" x2="13" y2="12" />
        </svg>
      </button>

      {/* Align right */}
      <button
        type="button"
        title="Align right"
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        className={buttonClass(editor.isActive({ textAlign: "right" }))}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <line x1="2" y1="4" x2="14" y2="4" />
          <line x1="6" y1="8" x2="14" y2="8" />
          <line x1="4" y1="12" x2="14" y2="12" />
        </svg>
      </button>

      <div className="mx-1 h-6 w-px bg-border" />

    {/* Bullet List */}
<button
  type="button"
  title="Bullet List"
  onClick={() => editor.chain().focus().toggleBulletList().run()}
  className={buttonClass(editor.isActive("bulletList"))}
>
  • List
</button>

{/* Numbered List */}
<button
  type="button"
  title="Numbered List"
  onClick={() => editor.chain().focus().toggleOrderedList().run()}
  className={buttonClass(editor.isActive("orderedList"))}
>
  1. List
</button>

      {/* Quote */}
      <button
        type="button"
        title="Quote"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={buttonClass(editor.isActive("blockquote"))}
      >
        “
      </button>

      <div className="mx-1 h-6 w-px bg-border" />

      {/* Sallallahu alayhi wasallam */}
      <button
        type="button"
        title="Peace be upon him (ﷺ)"
        onClick={() => editor.chain().focus().insertContent("ﷺ").run()}
        className={buttonClass()}
      >
        ﷺ
      </button>

      {/* Jalla jalaluhu */}
      <button
        type="button"
        title="Glorified and Exalted is He (ﷻ)"
        onClick={() => editor.chain().focus().insertContent("ﷻ").run()}
        className={buttonClass()}
      >
        ﷻ
      </button>
    </div>
  );
}
