/** Thrown when the user closes the Google sheet: callers should just ignore it. */
export class AuthCancelled extends Error {
  constructor() {
    super('cancelled');
  }
}
