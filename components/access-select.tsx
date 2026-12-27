import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ShareRole } from "@/lib/documents";

type Props = {
  label: string;
  value: ShareRole;
  disabled?: boolean;
  onChange: (role: ShareRole) => void;
};

export function AccessSelect({ label, value, disabled, onChange }: Props) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(v) => onChange(v as ShareRole)}>
      <SelectTrigger aria-label={label} className="w-30">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="editor">Can edit</SelectItem>
        <SelectItem value="viewer">View only</SelectItem>
      </SelectContent>
    </Select>
  );
}
