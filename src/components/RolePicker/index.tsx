import { useLingui } from '@lingui/react/macro';

import type { Role } from '../../state/types';
import { SegmentedPicker, type SegmentedOption } from '../SegmentedPicker';

type Props = {
  value: Role;
  /**
   * How to name one option, so two pickers on the same screen never collide in a query:
   * `Share as reader` in Sharing's header, `Set bob@example.com to writer` on a member row.
   */
  labelFor: (role: Role) => string;
  disabled?: boolean;
  /** A member card's picker is the card's own (`card`); the invite role's sits on the header's
   * sky. */
  track?: 'card' | 'surface';
  size?: 'regular' | 'compact' | 'small';
  onChange: (role: Role) => void;
};

export function RolePicker({ value, labelFor, disabled = false, track, size, onChange }: Props) {
  const { t } = useLingui();
  // Declaration order, weakest first — the same order the database's enum is written in. Built in
  // render, so the titles are in the language active now. The `small` picker has a third less room
  // per segment than a member row's, so it carries its own `short` names: English reads the same,
  // and a language whose word does not fit there still keeps the whole word on the member rows.
  const small = size === 'small';
  const roles: SegmentedOption<Role>[] = [
    {
      value: 'reader',
      title: small
        ? t({
            context: 'short',
            comment:
              'Role picker option (noun) beside the invite field: a member who can only see the list. Fits about 6 characters (5 in Cyrillic): one of three segments of the narrowest picker. A short word; abbreviate with a period only if the language has none.',
            message: 'Reader',
          })
        : t({
            comment:
              'Role picker option (noun) on a member row: a member who can only see the list. Fits about 9 characters (8 in Cyrillic): one of three equal segments.',
            message: 'Reader',
          }),
    },
    {
      value: 'writer',
      title: small
        ? t({
            context: 'short',
            comment:
              'Role picker option (noun) beside the invite field: a member who can add, tick off and rename items. Fits about 6 characters (5 in Cyrillic): one of three segments of the narrowest picker. A short word; abbreviate with a period only if the language has none.',
            message: 'Writer',
          })
        : t({
            comment:
              'Role picker option (noun) on a member row: a member who can add, tick off and rename items. Fits about 9 characters (8 in Cyrillic): one of three equal segments.',
            message: 'Writer',
          }),
    },
    {
      value: 'owner',
      title: small
        ? t({
            context: 'short',
            comment:
              'Role picker option (noun) beside the invite field: a member who can also rename, share and delete the list. Fits about 6 characters (5 in Cyrillic): one of three segments of the narrowest picker. A short word; abbreviate with a period only if the language has none.',
            message: 'Owner',
          })
        : t({
            comment:
              'Role picker option (noun) on a member row: a member who can also rename, share and delete the list. Fits about 9 characters (8 in Cyrillic): one of three equal segments.',
            message: 'Owner',
          }),
    },
  ];

  return (
    <SegmentedPicker
      options={roles}
      value={value}
      labelFor={labelFor}
      disabled={disabled}
      track={track}
      size={size}
      onChange={onChange}
    />
  );
}
