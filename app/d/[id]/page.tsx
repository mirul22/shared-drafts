import { notFound } from "next/navigation";
import { DocumentEditor } from "@/components/editor";
import { ShareDialog } from "@/components/share-dialog";
import { SignIn } from "@/components/sign-in";
import { documentId } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getDocument, listShares, listUsers } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ simplified?: string }>;
};

async function loadDocument(params: Props["params"], userId: string) {
  try {
    return await getDocument(await getDb(), userId, await documentId(params));
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}

export default async function DocumentPage({ params, searchParams }: Props) {
  const user = await currentUser();
  const db = await getDb();
  const users = await listUsers(db);
  if (!user) return <SignIn users={users} />;

  const doc = await loadDocument(params, user.id);
  const { simplified } = await searchParams;

  return (
    <DocumentEditor
      doc={doc}
      notice={
        simplified
          ? "This file had tables or images. The text was kept, but the editor doesn't support them."
          : undefined
      }
      share={
        doc.role === "owner" && (
          <ShareDialog
            documentId={doc.id}
            initialShares={await listShares(db, user.id, doc.id)}
            people={users.filter((u) => u.id !== user.id)}
          />
        )
      }
      userName={user.name}
    />
  );
}
