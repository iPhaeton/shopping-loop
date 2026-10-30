import { t } from '@lingui/core/macro';

/**
 * The AI assistant's name, in one place because five places say it: the Chat screen's title (large,
 * and small while typing), the floating button's label, Account's card and its switch, and the web
 * tab. A function, read at render: a component showing it calls `useLingui()` itself.
 */
export function assistantName(): string {
  return t({
    comment:
      "The AI assistant's name: the Chat screen's title, the label of the round button that opens it, and the label of its switch on Account. Fits about 16 characters (14 in Cyrillic): set large as the title, and small between Back and New chat while typing. It must say plainly this is an AI, never a person's name.",
    message: 'AI assistant',
  });
}
