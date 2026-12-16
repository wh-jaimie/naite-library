-- 2026-11(탈것) 수료: 신청 기능 전이라 신청 없이 그 달 8번 이상 기록이면 수료. 12월부터는 기존 규칙. 여러 번 실행해도 안전.
create or replace function public.my_grad_themes(p_reader text, p_voice text default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_voice text; v_out jsonb := '[]'::jsonb; r record; v_m date;
begin
  if coalesce(length(p_reader),0) not between 16 and 64 then return v_out; end if;
  v_voice := case when coalesce(length(p_voice),0) between 16 and 64 then p_voice end;
  for r in select j.theme_key, j.voice from public.study_joins j where j.reader = p_reader loop
    v_m := public.theme_month(r.theme_key);
    if public.rec_days(p_reader, v_m, (v_m + interval '1 month')::date) >= 8
       and (v_m < date '2026-12-01'
            or public.rev_count(array_remove(array[p_reader, v_voice, r.voice], null), v_m, (v_m + interval '1 month')::date) >= 3) then
      v_out := v_out || jsonb_build_object('key', r.theme_key, 'month', v_m);
    end if;
  end loop;
  if not exists (select 1 from jsonb_array_elements(v_out) g where g->>'key' = 'vehicles')
     and public.rec_days(p_reader, date '2026-11-01', date '2026-12-01') >= 8 then
    v_out := v_out || jsonb_build_object('key', 'vehicles', 'month', date '2026-11-01');
  end if;
  return v_out;
end $$;
