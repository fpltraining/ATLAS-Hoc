-- Xếp hạng tự nguyện theo ngôn ngữ và lớp đầu vào. Không trả tên, email hay mã tài khoản.
create table if not exists public.h_league (
  uid uuid not null references auth.users(id) on delete cascade,
  lang text not null check(lang in ('en','zh')),
  alias bigint generated always as identity unique,
  primary key(uid,lang)
);
alter table public.h_league enable row level security;
revoke all on public.h_league from public, anon, authenticated;

create or replace function public.h_standings(subject text, participation boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
declare board jsonb;
begin
  if me is null or subject is null or subject not in ('en','zh') then raise exception 'invalid request'; end if;
  if participation is true then
    insert into public.h_league(uid, lang) values(me,subject) on conflict do nothing;
  elsif participation is false then
    delete from public.h_league where uid = me and lang = subject;
  end if;
  with saves as (
    select l.alias, l.uid = me as mine,
      case when subject='zh' then s.data->'zh' else s.data end as profile
    from public.h_league l join public.connectlife_save s on s.user_id=l.uid
    where l.lang=subject
  ), scores as (
    select alias, mine, (profile#>>'{dauVao,lv}')::int as level,
      case when profile->>'xp' ~ '^[0-9]{1,8}$' then (profile->>'xp')::int else 0 end as xp
    from saves where profile#>>'{dauVao,lv}' ~ '^[1-5]$'
  ), ranked as (
    select *, dense_rank() over(order by xp desc) as pos,
      dense_rank() over(partition by level order by xp desc) as within_class from scores
  ), teams as (
    select level, count(*) as members, round(avg(xp),1) as points,
      dense_rank() over(order by round(avg(xp),1) desc) as pos from scores group by level
  )
  select jsonb_build_object('joined',exists(select from public.h_league where uid=me and lang=subject),
    'students',coalesce((select jsonb_agg(to_jsonb(r) order by r.xp desc,r.alias)
      from (select * from (select * from ranked order by xp desc,alias limit 30) t
        union select * from ranked where mine) r),'[]'::jsonb),
    'classes',coalesce((select jsonb_agg(to_jsonb(t) order by t.pos,t.level) from teams t),'[]'::jsonb))
  into board;
  return board;
end $$;
revoke all on function public.h_standings(text,boolean) from public,anon;
grant execute on function public.h_standings(text,boolean) to authenticated;
