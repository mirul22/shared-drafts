import Link from "next/link";

export default function NotFound() {
  return (
    <main className="narrow">
      <h1>Document not found</h1>
      <p>It may have been deleted, or it isn&apos;t shared with you.</p>
      <p><Link href="/">Go to your documents</Link></p>
    </main>
  );
}
