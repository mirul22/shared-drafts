import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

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
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex items-center gap-1 overflow-x-auto px-4 py-2 sm:justify-center"
    >
      <Select value={String(state.block)} onValueChange={setBlock}>
        <SelectTrigger aria-label="Text style" className="w-34 shrink-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          onCloseAutoFocus={(e) => {
            e.preventDefault(); // go back to the text, not to this menu
            editor.commands.focus();
          }}
        >
          <SelectItem value="0">Normal text</SelectItem>
          <SelectItem value="1">Heading 1</SelectItem>
          <SelectItem value="2">Heading 2</SelectItem>
          <SelectItem value="3">Heading 3</SelectItem>
        </SelectContent>
      </Select>
      <Tool label="Bold" keys="Ctrl+B" icon={Bold} on={state.bold} run={() => chain().toggleBold().run()} />
      <Tool label="Italic" keys="Ctrl+I" icon={Italic} on={state.italic} run={() => chain().toggleItalic().run()} />
      <Tool label="Underline" keys="Ctrl+U" icon={Underline} on={state.underline} run={() => chain().toggleUnderline().run()} />
      <Tool label="Bulleted list" icon={List} on={state.bullets} run={() => chain().toggleBulletList().run()} />
      <Tool label="Numbered list" icon={ListOrdered} on={state.numbers} run={() => chain().toggleOrderedList().run()} />
      <Tool label="Undo" keys="Ctrl+Z" icon={Undo2} disabled={!state.canUndo} run={() => chain().undo().run()} />
      <Tool label="Redo" keys="Ctrl+Y" icon={Redo2} disabled={!state.canRedo} run={() => chain().redo().run()} />
    </div>
  );
}

type ToolProps = {
  label: string;
  keys?: string;
  icon: LucideIcon;
  on?: boolean;
  disabled?: boolean;
  run: () => void;
};

function Tool({ label, keys, icon: Icon, on, disabled, run }: ToolProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("shrink-0", on && "bg-accent text-primary")}
          aria-label={label}
          aria-pressed={on}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()} // keep the text selection
          onClick={run}
        >
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{keys ? `${label} (${keys})` : label}</TooltipContent>
    </Tooltip>
  );
}
