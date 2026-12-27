import { AppError } from "./errors";

/** Calls our API from the browser. Status 0 means the server wasn't reached. */
export async function callApi<T>(method: string, url: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: isForm || body === undefined ? undefined : { "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new AppError(0, "Can't reach the server. Check your connection.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AppError(response.status, data?.error ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof AppError ? error.message : "Something went wrong. Please try again.";
}
