"use client";

export default function ErrorPage() {
  return (
    <main className="narrow">
      <h1>This page didn&apos;t load</h1>
      <p>Something went wrong on our side. Your saved documents are safe.</p>
      <button className="primary" onClick={() => window.location.reload()}>Try again</button>
    </main>
  );
}
