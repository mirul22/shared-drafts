import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-4 px-6 py-24">
      <h1 className="text-xl font-semibold">Document not found</h1>
      <p>It may have been deleted, or it isn&apos;t shared with you.</p>
      <p><Link className="text-primary underline" href="/">Go to your documents</Link></p>
    </main>
  );
}
