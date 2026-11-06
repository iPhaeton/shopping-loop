import type { Role } from '../types';

/** Mirrors the enum's declaration order, which is what `role >= 'writer'` means in the policies. */
export const RANK: Record<Role, number> = { reader: 0, writer: 1, owner: 2 };
