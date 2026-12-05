-- Everything the public site reads, in one call: public_snapshot().
-- Runs as the caller, so row level security decides what is in it (anon: public events and
-- approved fighters only). lib/data/from-db.ts turns it into the shapes the pages already use.
-- Order: oldest first (created_at), the same order the demo file had.

create function public.public_snapshot() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'fighters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', f.slug, 'name', f.full_name, 'nickname', f.nickname, 'age', f.age,
        'sport', f.sport, 'weight', f.weight, 'clubSlug', f.club_slug, 'clubName', f.club_name,
        'country', f.country, 'height', f.height_cm, 'reach', f.reach_cm, 'stance', f.stance,
        'coach', f.coach_name, 'photo', f.photo_path,
        'prior', jsonb_build_array(f.prior_w, f.prior_l, f.prior_d),
        'priorMethods', jsonb_build_array(f.prior_ko, f.prior_sub, f.prior_dec)
      ) order by x.created_at, x.id)
      from public.v_fighters_public f join public.fighters x on x.id = f.id
    ), '[]'),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', e.slug, 'name', e.name, 'sport', e.sport, 'type', e.type, 'status', e.status,
        'date', to_char(e.starts_at at time zone 'Europe/Riga', 'YYYY-MM-DD'),
        'time', to_char(e.starts_at at time zone 'Europe/Riga', 'HH24:MI'),
        'venue', v.name, 'city', v.city, 'org', o.name,
        'tickets', e.tickets_text, 'image', e.image_path,
        'divisions', (
          select jsonb_agg(jsonb_build_object(
            'code', d.code, 'age', ag.code, 'ageName', ag.name, 'gender', d.gender, 'weight', d.weight_label
          ) order by ed.sort)
          from public.event_divisions ed
          join public.divisions d on d.id = ed.division_id
          join public.age_groups ag on ag.id = d.age_group_id
          where ed.event_id = e.id
        ),
        'bouts', coalesce((
          select jsonb_agg(jsonb_build_object(
            'position', b.position, 'division', d.code, 'stage', b.stage, 'weight', b.weight_label,
            'rounds', b.rounds, 'minutes', b.round_minutes, 'title', b.title, 'note', b.note,
            'schedule', b.schedule_label, 'status', b.status, 'round', b.current_round,
            'clockMs', b.clock_paused_ms, 'roundStartedAt', b.round_started_at,
            'red', (select to_jsonb(c) - 'bout_id' - 'corner' from public.v_bout_corners c
                    where c.bout_id = b.id and c.corner = 'red'),
            'blue', (select to_jsonb(c) - 'bout_id' - 'corner' from public.v_bout_corners c
                     where c.bout_id = b.id and c.corner = 'blue'),
            'judges', coalesce((
              select jsonb_agg(jsonb_build_object(
                'name', o2.full_name,
                'rounds', coalesce((
                  select jsonb_agg(jsonb_build_array(s.red, s.blue) order by s.round)
                  from public.scorecards s
                  where s.bout_id = b.id and s.official_id = ja.official_id
                ), '[]')
              ) order by ja.seat)
              from public.judge_assignments ja join public.officials o2 on o2.id = ja.official_id
              where ja.bout_id = b.id
            ), '[]'),
            'result', (
              select jsonb_build_object('winner', r.winner, 'method', r.method, 'detail', r.detail,
                                        'round', r.round, 'time', r.time)
              from public.results r where r.bout_id = b.id
            )
          ) order by b.position)
          from public.bouts b left join public.divisions d on d.id = b.division_id
          where b.event_id = e.id and b.status <> 'cancelled'
        ), '[]')
      ) order by e.created_at, e.id)
      from public.events e
      left join public.venues v on v.id = e.venue_id
      join public.organizations o on o.id = e.organization_id
      where e.status in ('published', 'live', 'finished')
    ), '[]')
  )
$$;

grant execute on function public.public_snapshot() to anon, authenticated;
