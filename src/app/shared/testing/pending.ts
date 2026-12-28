/** A promise the test settles by hand, to look at a page while its request is still running. */
export function pending<T>(): Promise<T> & { resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return Object.assign(promise, { resolve });
}

/** A failed request, ready before the page asks for it, so that it is never reported unhandled. */
export function rejected<T = never>(error: unknown): Promise<T> {
  const promise = Promise.reject<T>(error);
  promise.catch(() => undefined);
  return promise;
}
