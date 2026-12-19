/**
 * Custom HTTP Error untuk menyeragamkan response status code & payload JSON.
 */
class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

module.exports = HttpError;
