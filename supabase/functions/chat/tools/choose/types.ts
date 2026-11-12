/** The choose tool's input, as the model writes it: its handles are kept (`keepsHandles`). */
export type ChooseInput = { question: string; rows: string[] };

/** A pick's result: the picked row's handle, or `look_up_first` when its entry has left the map. */
export type Chosen =
  | { status: 'chosen'; row: string }
  | { readonly status: 'refused'; readonly code: 'look_up_first'; readonly message: string };
