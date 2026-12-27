"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <main className="mx-auto max-w-md space-y-4 px-6 py-24">
      <h1 className="text-xl font-semibold">This page didn&apos;t load</h1>
      <p>Something went wrong on our side. Your saved documents are safe.</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  );
}
