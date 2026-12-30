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
  ), entrants as (
    select alias,mine,profile,case when profile#>>'{dauVao,lv}' ~ '^[0-5]$'
      then (profile#>>'{dauVao,lv}')::int else 0 end as lv
    from saves where jsonb_typeof(profile)='object'
  ), students as (
    select alias, mine, case when subject='zh' then
      case when profile#>>'{totNghiep,zh,HSK 5}' is not null then 5
        when lv>=4 or profile#>>'{totNghiep,zh,HSK 4}' is not null then 4
        when lv>=2 or profile#>>'{totNghiep,zh,HSK 2}' is not null then 3
        when lv>=1 or profile#>>'{totNghiep,zh,Nền tảng}' is not null then 2 else 1 end
      else case when profile->>'totNghiepCL' is not null then 5
        when lv>=4 or profile#>>'{totNghiep,en,A2 – B1}' is not null then 4
        when lv>=3 or profile#>>'{totNghiep,en,A1}' is not null then 3
        when lv>=2 or profile#>>'{totNghiep,en,Nền tảng}' is not null then 2 else 1 end
      end as level
    from entrants
  ), teams as (
    select level,count(*) members from students group by level
  )
  select jsonb_build_object('joined',exists(select from public.h_league where uid=me and lang=subject),
    'students',coalesce((select jsonb_agg(to_jsonb(r) order by r.level desc,r.alias)
      from (select * from (select * from students order by level desc,alias limit 30) t
        union select * from students where mine) r),'[]'::jsonb),
    'classes',coalesce((select jsonb_agg(to_jsonb(t) order by t.level desc) from teams t),'[]'::jsonb))
  into board;
  return board;
end $$;
revoke all on function public.h_standings(text,boolean) from public,anon;
grant execute on function public.h_standings(text,boolean) to authenticated;
