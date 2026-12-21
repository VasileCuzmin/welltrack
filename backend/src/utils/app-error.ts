export interface FieldError {
  field: string;
  message: string;
}

/** An error whose message is safe to send to the client. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: FieldError[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}
