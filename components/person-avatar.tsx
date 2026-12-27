import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function PersonAvatar({ name }: { name: string }) {
  const initials = name.split(" ").map((word) => word[0]).join("").slice(0, 2);
  return (
    <Avatar className="size-8" title={name}>
      <AvatarFallback className="bg-accent text-xs text-accent-foreground">{initials}</AvatarFallback>
    </Avatar>
  );
}
