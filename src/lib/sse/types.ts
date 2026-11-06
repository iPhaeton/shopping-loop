export type SseFrame = { event: string; data: string };

export type SseParser = {
  /** The next bytes, or text already decoded. */
  push: (chunk: Uint8Array | string) => void;
  /** The stream ended. A frame that never got its blank line is dropped. */
  end: () => void;
};
