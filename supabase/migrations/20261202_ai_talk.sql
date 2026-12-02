-- Đếm lượt nói chuyện với AI mỗi ngày (hàm supabase/functions/talk). Chạy một lần trong Supabase → SQL Editor.
-- who: 'u:<mã tài khoản>' khi đã đăng nhập, 'd:<mã máy ngẫu nhiên>' khi chưa, 'ip:<địa chỉ IP>'. Không lưu câu nói.
-- Chỉ hàm trên máy chủ (khoá service role) gọi được; app không đọc, không ghi bảng này.
create table if not exists public.ai_talk_usage (
  day date not null,
  who text not null,
  n integer not null default 0,
  primary key (day, who)
);
alter table public.ai_talk_usage enable row level security;   -- không tạo policy: anon / authenticated không đụng được

create or replace function public.ai_talk_bump(p_who text) returns integer
language sql security definer set search_path = public as $$
  insert into public.ai_talk_usage (day, who, n)
  values ((now() at time zone 'Asia/Ho_Chi_Minh')::date, left(p_who, 80), 1)
  on conflict (day, who) do update set n = public.ai_talk_usage.n + 1
  returning n;
$$;
revoke all on function public.ai_talk_bump(text) from public, anon, authenticated;

-- Xem nhanh: số lượt hôm nay
--   select who, n from ai_talk_usage where day = (now() at time zone 'Asia/Ho_Chi_Minh')::date order by n desc;
-- Dọn bớt dữ liệu cũ hơn 30 ngày:
--   delete from ai_talk_usage where day < (now() at time zone 'Asia/Ho_Chi_Minh')::date - 30;
