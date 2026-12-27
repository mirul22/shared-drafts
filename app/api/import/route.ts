import { requireUser, respond } from "@/lib/api";
import { getDb } from "@/lib/db";
import { createDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { importFile } from "@/lib/import-file";

export function POST(request: Request) {
  return respond(async () => {
    const user = await requireUser();
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) throw new AppError(400, "Choose a file to import.");
    const { simplified, ...document } = await importFile(
      file.name,
      new Uint8Array(await file.arrayBuffer()),
    );
    return { id: await createDocument(await getDb(), user.id, document), simplified };
  });
}
