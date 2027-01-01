-- Fix friendship message tracking: PostgreSQL has no min(uuid)/max(uuid) aggregates.
-- Keep the same canonical member ordering by selecting the first UUID in each sort order.
CREATE OR REPLACE FUNCTION public.track_skycall_friendship_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  conversation_kind text;
  participant_low uuid;
  participant_high uuid;
  next_count bigint;
  earned_level integer;
  level_slug text;
  level_number integer;
  fixed_type_id uuid;
begin
  select c.kind into conversation_kind
  from public.skycall_chat_conversations c
  where c.id = new.conversation_id;

  if conversation_kind = 'direct' then
    select
      (array_agg(m.user_id order by m.user_id))[1],
      (array_agg(m.user_id order by m.user_id desc))[1]
    into participant_low, participant_high
    from public.skycall_chat_members m
    where m.conversation_id = new.conversation_id;

    if participant_low is not null
       and participant_high is not null
       and participant_low <> participant_high then
      insert into public.skycall_friendship_progress(member_low, member_high, message_count, updated_at)
      values (participant_low, participant_high, 1, now())
      on conflict (member_low, member_high)
      do update set
        message_count = public.skycall_friendship_progress.message_count + 1,
        updated_at = now()
      returning message_count into next_count;

      earned_level := case
        when next_count >= 1000 then 8
        when next_count >= 600 then 7
        when next_count >= 300 then 6
        when next_count >= 150 then 5
        when next_count >= 75 then 4
        when next_count >= 30 then 3
        when next_count >= 10 then 2
        when next_count >= 1 then 1
        else 0
      end;

      for level_number in 1..earned_level loop
        level_slug := case level_number
          when 1 then 'friendship-familiar-faces'
          when 2 then 'friendship-friendly-company'
          when 3 then 'friendship-little-companions'
          when 4 then 'friendship-trusted-company'
          when 5 then 'friendship-close-companions'
          when 6 then 'friendship-dear-to-me'
          when 7 then 'friendship-a-familiar-home'
          when 8 then 'friendship-always-in-good-company'
        end;

        select id into fixed_type_id
        from public.skycall_heart_types
        where slug = level_slug;

        if fixed_type_id is not null then
          insert into public.skycall_friendship_collectibles(
            member_low, member_high, friendship_level, heart_type_id
          )
          values (participant_low, participant_high, level_number, fixed_type_id)
          on conflict (member_low, member_high, friendship_level) do nothing;
        end if;
      end loop;
    end if;
  end if;

  return new;
end;
$function$;
