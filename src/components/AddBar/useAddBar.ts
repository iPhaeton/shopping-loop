import { useState } from 'react';

import type { AddBarInput } from './types';

export function useAddBar({ initialValue, controlledValue, submittable, onChangeText, onSubmit }: AddBarInput) {
  const [draft, setDraft] = useState(initialValue);
  const controlled = controlledValue !== undefined;
  const value = controlled ? controlledValue : draft;
  const canSubmit = submittable ?? value.trim().length > 0;

  function change(text: string) {
    if (!controlled) setDraft(text);
    onChangeText?.(text);
  }

  function submit() {
    if (!canSubmit) return;
    onSubmit(value);
    if (!controlled) setDraft('');
  }

  return { value, canSubmit, change, submit };
}
