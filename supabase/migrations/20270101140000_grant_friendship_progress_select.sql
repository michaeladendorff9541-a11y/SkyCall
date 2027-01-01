-- The friendship progress table is read-only to signed-in clients.
-- RLS limits rows to one of the two members in the friendship pair.
grant select on table public.skycall_friendship_progress to authenticated;
