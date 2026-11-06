/**
 * What the server wrote when it refused something, as every passthrough has it: a Postgres error
 * from PostgREST (`code` is the SQLSTATE), an auth-js `AuthError` (`code` is GoTrue's), or an Edge
 * Function's `{ code, message }` body. Structural, so this module imports nothing from supabase-js.
 */
export type ServerFailure = { message: string; code?: string | null };
