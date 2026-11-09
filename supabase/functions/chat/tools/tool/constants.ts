/**
 * The longest list name, item title or user name, in code points after trimming: the database's
 * checks (`supabase/migrations/20261109000000_name_length.sql`), and `MAX_NAME_LENGTH` in
 * `src/lib/limits/constants.ts`, kept equal by hand. A tool checks its text after the handles in it
 * have been swapped for names (task 36 step 7a, design points 8 and 10), so it refuses an over-long
 * one before the database does.
 */
export const MAX_NAME = 100;
