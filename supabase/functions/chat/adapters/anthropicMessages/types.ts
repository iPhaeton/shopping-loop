export type Block = { type: string; [key: string]: unknown };
export type MessageParam = { role: 'user' | 'assistant' | 'system'; content: string | Block[] };
