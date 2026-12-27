import type { PersonHere } from "@/lib/collaboration";
import { PersonAvatar } from "./person-avatar";

export function PeopleHere({ people }: { people: PersonHere[] }) {
  if (people.length === 0) return null;
  const label = people.map((p) => `${p.name} is ${p.editing ? "editing" : "here"}`).join(", ");
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <div className="flex -space-x-2">
        {people.map((person) => (
          <span key={person.id} className="relative rounded-full ring-2 ring-card">
            <PersonAvatar name={person.name} />
            <span
              className={`absolute right-0 bottom-0 size-2.5 rounded-full ring-2 ring-card ${person.editing ? "bg-primary" : "bg-muted-foreground"}`}
            />
          </span>
        ))}
      </div>
      <span className="hidden text-sm text-muted-foreground lg:inline">{label}</span>
    </div>
  );
}
