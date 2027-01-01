-- Add covering indexes for the four foreign keys identified by Supabase's
-- database advisor. These are additive and do not alter row access or data.
create index if not exists skycall_chat_conversations_created_by_idx
  on public.skycall_chat_conversations (created_by);

create index if not exists skycall_chat_messages_sender_id_idx
  on public.skycall_chat_messages (sender_id);

create index if not exists skycall_friendship_collectibles_heart_type_id_idx
  on public.skycall_friendship_collectibles (heart_type_id);

create index if not exists skycall_friendship_progress_member_high_idx
  on public.skycall_friendship_progress (member_high);
