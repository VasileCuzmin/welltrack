/** One invalid field in a validation error. `field` is empty when the whole body is invalid. */
export interface FieldError {
  field: string;
  message: string;
}

/** The body of every error response from the backend. */
export interface ApiErrorBody {
  error: string;
  details?: FieldError[];
}
