import { useEditorState, type Editor } from "@tiptap/react";
import type { ReactNode } from "react";

type Level = 1 | 2 | 3;

export function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: ([1, 2, 3] as const).find((level) => e.isActive("heading", { level })) ?? 0,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  function setBlock(value: string) {
    const level = Number(value);
    if (level === 0) chain().setParagraph().run();
    else chain().setHeading({ level: level as Level }).run();
  }

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <select
        aria-label="Text style"
        value={state.block}
        onChange={(e) => setBlock(e.target.value)}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <Tool label="Bold (Ctrl+B)" on={state.bold} run={() => chain().toggleBold().run()}>
        <b>B</b>
      </Tool>
      <Tool label="Italic (Ctrl+I)" on={state.italic} run={() => chain().toggleItalic().run()}>
        <i>I</i>
      </Tool>
      <Tool
        label="Underline (Ctrl+U)"
        on={state.underline}
        run={() => chain().toggleUnderline().run()}
      >
        <u>U</u>
      </Tool>
      <Tool label="Bulleted list" on={state.bullets} run={() => chain().toggleBulletList().run()}>
        <Icon path="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
      </Tool>
      <Tool label="Numbered list" on={state.numbers} run={() => chain().toggleOrderedList().run()}>
        <Icon path="M10 6h10M10 12h10M10 18h10M4 4l1.5-1v5M4 14.5c.5-1.5 3-1 2.5.5L4 18.500h3" />
      </Tool>
      <Tool label="Undo (Ctrl+Z)" disabled={!state.canUndo} run={() => chain().undo().run()}>
        <Icon path="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
      </Tool>
      <Tool label="Redo (Ctrl+Y)" disabled={!state.canRedo} run={() => chain().redo().run()}>
        <Icon path="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
      </Tool>
    </div>
  );
}

type ToolProps = {
  label: string;
  on?: boolean;
  disabled?: boolean;
  run: () => void;
  children: ReactNode;
};

function Tool({ label, on, disabled, run, children }: ToolProps) {
  return (
    <button
      type="button"
      className="tool"
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the text selection
      onClick={run}
    >
      {children}
    </button>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
