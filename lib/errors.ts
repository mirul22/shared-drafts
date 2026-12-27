/** An error that is safe to show to the user, with the HTTP status to send. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
