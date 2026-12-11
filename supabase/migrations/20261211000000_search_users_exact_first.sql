-- The people search puts a person whose whole name is the query first (task 56 step 1).
--
-- It returned the first five names in alphabetical order, so five other names that contain "Bob"
-- and sort before it could cut "Bob" off, and nobody could tell that the person searched for exists.
-- The AI chat's `find_people` takes a whole match as the person meant and leaves out the rest, so it
-- has to see one. The app's own people search calls this function too, and now shows it first as well.
--
-- Everything but the `order by` is 20261008000000_invitations.sql's body. Names are unique ignoring
-- case, so at most one row sorts first. `create or replace` keeps the signature and the grants.
create or replace function public.search_users_by_name(p_query text, p_list_id uuid default null)
returns table (user_id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.name
    from public.users u
   where u.name is not null
     and u.id <> (select auth.uid())
     and lower(u.name) like '%' || lower(
       -- Escape a typed wildcard character so it searches literally. Backslash first, so it doesn't
       -- interfere with the % / _ escaping that follows it.
       replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_')
     ) || '%' escape '\'
     and (
       not exists (
         select 1 from public.list_members o
          where o.list_id = p_list_id and o.user_id = (select auth.uid()) and o.role = 'owner'
       )
       or u.id not in (
         select m.user_id from public.list_members m where m.list_id = p_list_id
         union all
         select i.invitee_id from public.list_invitations i
          where i.list_id = p_list_id and i.status = 'pending'
       )
     )
   order by (lower(u.name) = lower(trim(p_query))) desc, u.name
   limit 5
$$;
