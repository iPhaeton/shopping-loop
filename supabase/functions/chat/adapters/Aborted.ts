/** The request's signal fired: the client is gone, and nothing more is spent. */
export class Aborted extends Error {
  constructor() {
    super('aborted');
  }
}
