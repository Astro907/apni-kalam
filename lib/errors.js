// An error with an HTTP status. The message is shown (and often spoken) to the user, so it
// is always plain language.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
