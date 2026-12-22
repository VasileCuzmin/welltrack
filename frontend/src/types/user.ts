/** The authenticated user's profile, as returned by the backend. */
export interface User {
  id: string;
  email: string;
  displayName: string;
  /** IANA time zone name, e.g. "America/New_York". */
  timezone: string;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

/** Returned by register and login. */
export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName?: string;
  timezone?: string;
}
