-- Harden Arena duel elapsed-time validation and Classroom join RPC
create or replace function public.submit_duel_result(
  p_duel_id uuid,
  p_score integer,
  p_time_ms integer,
  p_answers jsonb default '[]'::jsonb
)
returns public.duels
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_duel public.duels;
  v_score integer;
  v_time integer;
  v_server_elapsed integer;
  v_min_allowed_time integer;
  v_answers jsonb := case
    when p_answers is not null and jsonb_typeof(p_answers) = 'array' then p_answers
    else '[]'::jsonb
  end;
  v_q_count integer;
  v_winner uuid;
  v_loser uuid;
  v_winner_score integer;
  v_loser_score integer;
  v_winner_streak integer;
  v_winner_best integer;
  v_winner_shields integer;
  v_loser_streak integer;
  v_loser_shields integer;
  v_new_winner_streak integer;
  v_bounty_xp integer := 0;
  v_streak_wager_xp integer := 0;
  v_full_byte_bonus integer := 0;
  v_loser_full_byte integer := 0;
  v_shield_earned boolean := false;
  v_shield_consumed boolean := false;
  v_new_loser_streak integer := 0;
  v_winner_total_gain integer := 0;
  v_break_daily_streak boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_duel
    from public.duels d
   where d.id = p_duel_id
   for update;

  if not found or (v_uid <> v_duel.host_id and v_uid <> v_duel.guest_id) then
    raise exception 'Not a participant in this duel';
  end if;

  if v_duel.status = 'finished' then
    return v_duel;
  end if;

  if v_duel.status <> 'active' then
    raise exception 'Duel is not active';
  end if;

  v_q_count := greatest(1, cardinality(v_duel.question_ids));
  v_score := greatest(0, least(p_score, v_q_count));

  -- Prevent client time spoofing below server-observed wall clock minus streak bonus budget
  if v_duel.started_at is not null then
    v_server_elapsed := greatest(
      500,
      floor(extract(epoch from (now() - v_duel.started_at)) * 1000)::integer
    );
    v_min_allowed_time := greatest(500, v_server_elapsed - (v_q_count * 1500));
    v_time := greatest(v_min_allowed_time, coalesce(p_time_ms, 500));
  else
    v_time := greatest(500, coalesce(p_time_ms, 500));
  end if;

  if v_uid = v_duel.host_id and v_duel.host_finished_at is null then
    v_duel.host_score := v_score;
    v_duel.host_time_ms := v_time;
    v_duel.host_answers := v_answers;
    v_duel.host_finished_at := now();
  elsif v_uid = v_duel.guest_id and v_duel.guest_finished_at is null then
    v_duel.guest_score := v_score;
    v_duel.guest_time_ms := v_time;
    v_duel.guest_answers := v_answers;
    v_duel.guest_finished_at := now();
  end if;

  update public.duels
     set host_score = v_duel.host_score,
         host_time_ms = v_duel.host_time_ms,
         host_answers = v_duel.host_answers,
         host_finished_at = v_duel.host_finished_at,
         guest_score = v_duel.guest_score,
         guest_time_ms = v_duel.guest_time_ms,
         guest_answers = v_duel.guest_answers,
         guest_finished_at = v_duel.guest_finished_at
   where id = v_duel.id
   returning * into v_duel;

  if v_duel.host_finished_at is not null and v_duel.guest_finished_at is not null and not v_duel.settled then
    if v_duel.host_score > v_duel.guest_score then
      v_winner := v_duel.host_id;
      v_loser := v_duel.guest_id;
      v_winner_score := v_duel.host_score;
      v_loser_score := v_duel.guest_score;
    elsif v_duel.guest_score > v_duel.host_score then
      v_winner := v_duel.guest_id;
      v_loser := v_duel.host_id;
      v_winner_score := v_duel.guest_score;
      v_loser_score := v_duel.host_score;
    elsif v_duel.host_time_ms < v_duel.guest_time_ms then
      v_winner := v_duel.host_id;
      v_loser := v_duel.guest_id;
      v_winner_score := v_duel.host_score;
      v_loser_score := v_duel.guest_score;
    elsif v_duel.guest_time_ms < v_duel.host_time_ms then
      v_winner := v_duel.guest_id;
      v_loser := v_duel.host_id;
      v_winner_score := v_duel.guest_score;
      v_loser_score := v_duel.host_score;
    else
      v_winner := null;
      v_loser := null;
    end if;

    if v_winner is not null and v_loser is not null then
      if v_winner < v_loser then
        perform 1 from public.user_profiles where user_id = v_winner for update;
        perform 1 from public.user_profiles where user_id = v_loser for update;
      else
        perform 1 from public.user_profiles where user_id = v_loser for update;
        perform 1 from public.user_profiles where user_id = v_winner for update;
      end if;

      select coalesce(duel_win_streak, 0), coalesce(duel_best_streak, 0), coalesce(streak_shields, 0)
        into v_winner_streak, v_winner_best, v_winner_shields
        from public.user_profiles where user_id = v_winner;

      select coalesce(duel_win_streak, 0), coalesce(streak_shields, 0)
        into v_loser_streak, v_loser_shields
        from public.user_profiles where user_id = v_loser;

      v_winner_streak := coalesce(v_winner_streak, 0);
      v_winner_best := coalesce(v_winner_best, 0);
      v_winner_shields := coalesce(v_winner_shields, 0);
      v_loser_streak := coalesce(v_loser_streak, 0);
      v_loser_shields := coalesce(v_loser_shields, 0);

      v_new_winner_streak := v_winner_streak + 1;
      v_bounty_xp := case when v_loser_streak >= 2 then v_loser_streak * 25 else 0 end;
      v_streak_wager_xp := case when v_duel.wager_mode = 'streak' then 100 else 0 end;
      v_full_byte_bonus := case when v_winner_score = v_q_count then 25 else 0 end;
      v_loser_full_byte := case when v_loser_score = v_q_count then 25 else 0 end;
      v_shield_earned := (v_duel.wager_mode = 'streak' or v_loser_streak >= 2 or (v_new_winner_streak % 3 = 0)) and v_winner_shields < 3;
      v_shield_consumed := (v_duel.wager_mode = 'streak' or v_loser_streak > 0) and v_loser_shields > 0;
      v_new_loser_streak := case when v_shield_consumed then v_loser_streak else 0 end;
      v_break_daily_streak := v_duel.wager_mode = 'streak' and not v_shield_consumed;
      v_winner_total_gain := v_duel.wager_xp + v_streak_wager_xp + v_bounty_xp + v_full_byte_bonus;

      update public.user_profiles
         set duel_wins = duel_wins + 1,
             duel_win_streak = v_new_winner_streak,
             duel_best_streak = greatest(v_winner_best, v_new_winner_streak),
             streak_shields = v_winner_shields + (case when v_shield_earned then 1 else 0 end),
             lab_bonus_xp = lab_bonus_xp + v_winner_total_gain
       where user_id = v_winner;

      update public.leaderboard_entries
         set duel_wins = duel_wins + 1,
             duel_win_streak = v_new_winner_streak,
             all_time_xp = all_time_xp + v_winner_total_gain,
             weekly_xp = weekly_xp + v_winner_total_gain
       where user_id = v_winner;

      update public.user_profiles
         set duel_losses = duel_losses + 1,
             duel_win_streak = v_new_loser_streak,
             streak_shields = v_loser_shields - (case when v_shield_consumed then 1 else 0 end),
             streak_last_active_day = case when v_break_daily_streak then (current_date - 2) else streak_last_active_day end,
             lab_bonus_xp = lab_bonus_xp + v_loser_full_byte,
             xp_spent = xp_spent + v_duel.wager_xp
       where user_id = v_loser;

      update public.leaderboard_entries
         set duel_losses = duel_losses + 1,
             duel_win_streak = v_new_loser_streak,
             streak_days = case when v_break_daily_streak then 0 else streak_days end,
             all_time_xp = greatest(0, all_time_xp + v_loser_full_byte - v_duel.wager_xp),
             weekly_xp = greatest(0, weekly_xp + v_loser_full_byte - v_duel.wager_xp)
       where user_id = v_loser;
    end if;

    update public.duels
       set status = 'finished',
           winner_id = v_winner,
           settled = true,
           bounty_xp = v_bounty_xp,
           full_byte_bonus_xp = v_full_byte_bonus,
           shield_awarded = v_shield_earned,
           shield_consumed = v_shield_consumed
     where id = v_duel.id
     returning * into v_duel;
  end if;

  return v_duel;
end;
$function$;

revoke all on function public.submit_duel_result(uuid, integer, integer, jsonb) from public;
grant execute on function public.submit_duel_result(uuid, integer, integer, jsonb) to authenticated;

-- Encapsulate join-by-code lookup behind a SECURITY DEFINER RPC
create or replace function public.join_classroom(p_code text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_room public.classrooms;
  v_member_count integer := 1;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if length(v_code) <> 6 then
    raise exception 'Enter a 6-character classroom code.';
  end if;

  select * into v_room
    from public.classrooms c
   where c.join_code = v_code
   limit 1;

  if not found then
    raise exception 'No classroom found with that join code.';
  end if;

  insert into public.classroom_members (classroom_id, user_id)
  values (v_room.id, v_uid)
  on conflict (classroom_id, user_id) do nothing;

  select count(*)::integer into v_member_count
    from public.classroom_members cm
   where cm.classroom_id = v_room.id;

  return jsonb_build_object(
    'id', v_room.id,
    'name', v_room.name,
    'join_code', v_room.join_code,
    'created_by', v_room.created_by,
    'member_count', greatest(1, v_member_count)
  );
end;
$function$;

revoke all on function public.join_classroom(text) from public;
grant execute on function public.join_classroom(text) to authenticated;
