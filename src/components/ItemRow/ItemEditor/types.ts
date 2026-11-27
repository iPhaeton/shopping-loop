import type { Props as RowProps } from '../types';

export type Props = Pick<RowProps, 'item' | 'titleMaxLength' | 'noteMaxLength' | 'onRename' | 'onSetNote'> & {
  /** The band's colour, which the editor keeps behind it, as the row did. */
  color: string;
  /** Closes the editor: after Save, or on Cancel, which saves nothing. */
  onClose: () => void;
};

/** What `useItemEditor` reads from the editor's props. */
export type ItemEditorInput = Pick<Props, 'item' | 'onRename' | 'onSetNote' | 'onClose'>;
