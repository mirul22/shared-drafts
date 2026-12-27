import { DocumentList } from "@/components/document-list";
import { SignIn } from "@/components/sign-in";
import { UserMenu } from "@/components/user-menu";
import { getDb } from "@/lib/db";
import { listDocuments, listUsers } from "@/lib/documents";
import { currentUser } from "@/lib/session";

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function timeAgo(date: Date): string {
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (minutes > -1) return "Just now";
  if (minutes > -60) return relative.format(minutes, "minute");
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), "hour");
  return relative.format(Math.round(minutes / 60 / 24), "day");
}

export default async function HomePage() {
  const user = await currentUser();
  const db = await getDb();
  if (!user) return <SignIn users={await listUsers(db)} />;

  const documents = await listDocuments(db, user.id);
  return (
    <>
      <header className="flex h-16 items-center justify-between border-b bg-card px-4">
        <h1 className="text-lg font-semibold tracking-tight">Shared Drafts</h1>
        <UserMenu name={user.name} />
      </header>
      <DocumentList
        documents={documents.map(({ id, title, ownerName, role, updatedAt }) => ({
          id,
          title,
          ownerName,
          role,
          updated: timeAgo(updatedAt),
        }))}
      />
    </>
  );
}
