declare namespace Express {
  interface Locals {
    /** Set by requireAuth; only available on routes behind it. */
    userId: string;
  }
}
