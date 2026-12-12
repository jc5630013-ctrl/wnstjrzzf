-- 장편서재 백엔드 스키마 (Supabase / PostgreSQL)
-- Supabase SQL Editor에 통째로 붙여넣어 실행하세요. 여러 번 실행해도 안전하도록 drop 후 생성합니다.
-- 핵심 원칙: 권한과 한도는 화면이 아니라 DB가 지킵니다 (RLS + 트리거 + RPC).

drop view  if exists public.works_view;
drop table if exists public.favs, public.reports, public.clikes, public.comments, public.sales,
                     public.chapter_bodies, public.chapters, public.works, public.profiles cascade;

create table public.profiles (
  id   uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 12)
);

create table public.works (
  id        text primary key check (id ~ '^[a-z0-9]+$'),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author    text not null check (char_length(author) between 1 and 20),
  title     text not null check (char_length(title) between 1 and 60),
  genre     text not null,
  ai        text not null check (ai in ('pure','proof','plan','draft','gen')),
  status    text not null default 'ongoing' check (status in ('ongoing','done')),
  price     int  not null check (price between 0 and 15000),          -- 가격 상한 15,000원
  free      int  not null default 2 check (free between 0 and 99),     -- 무료 공개 화수
  synopsis  text not null check (char_length(synopsis) <= 500),
  hue       int  not null default 0,
  ch_count  int  not null default 0,                                   -- 트리거가 관리
  upd       bigint not null default 0,                                 -- 마지막 업데이트(ms)
  created   bigint not null default 0,
  label_history jsonb not null default '[]'
);

create table public.chapters (               -- 목차용 메타데이터: 누구나 읽을 수 있음
  id      text primary key check (id ~ '^[a-z0-9]+$'),
  work_id text not null references public.works(id) on delete cascade,
  n       numeric not null,
  title   text not null default '' check (char_length(title) <= 40),
  note    text not null default '' check (char_length(note) <= 500),
  t       bigint not null default 0,
  edited  bigint
);
create index on public.chapters (work_id, n);

create table public.chapter_bodies (          -- 본문: 무료 화·구매자·작가만 읽을 수 있음
  chapter_id text primary key references public.chapters(id) on delete cascade,
  body       text not null check (char_length(body) <= 10000)          -- 1화 최대 10,000자
);

create table public.sales (
  id      text primary key,
  work_id text not null references public.works(id) on delete cascade,
  user_id uuid not null,
  price   int  not null,
  t       bigint not null,
  unique (work_id, user_id)
);

create table public.comments (
  id      text primary key check (id ~ '^[a-z0-9]+$'),
  key     text not null,                       -- '작품id-w' 또는 '작품id-회차id'
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name    text not null,
  text    text not null check (char_length(text) between 1 and 300),
  t       bigint not null,
  parent  text,
  edited  bigint
);
create index on public.comments (key);

create table public.clikes  (id text primary key, cid text not null, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, t bigint not null, unique (cid, user_id));
create table public.reports (id text primary key, work_id text not null references public.works(id) on delete cascade, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, t bigint not null, unique (work_id, user_id));
create table public.favs    (id text primary key, work_id text not null references public.works(id) on delete cascade, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, t bigint not null, unique (work_id, user_id));

-- ---------- 도우미 ----------
create or replace function public.now_ms() returns bigint language sql stable as
$$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create or replace function public.day_start_ms() returns bigint language sql stable as   -- 한국 시간 기준 오늘 0시
$$ select (extract(epoch from (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')) * 1000)::bigint $$;

create or replace function public.owns_work(w text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from works where id = w and (price = 0 or author_id = auth.uid()))
      or exists (select 1 from sales where work_id = w and user_id = auth.uid())
$$;

create or replace function public.is_free_chapter(cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from chapters c2 where c2.work_id = c.work_id and c2.n < c.n) < w.free
    from chapters c join works w on w.id = c.work_id where c.id = cid
$$;

create or replace function public.is_work_author(w text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from works where id = w and author_id = auth.uid())
$$;

-- ---------- 한도(트리거) ----------
create or replace function public.trg_work_before_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.author_id is distinct from auth.uid() then raise exception 'not_author'; end if;
  if (select count(*) from works where author_id = new.author_id and created >= day_start_ms()) >= 1 then
    raise exception 'quota_work_day: 새 작품은 하루 1작품까지 등록할 수 있어요.'; end if;
  if new.ai = 'gen' and (select count(*) from works where author_id = new.author_id and ai = 'gen' and created >= now_ms() - 7*86400000) >= 2 then
    raise exception 'quota_gen_week: AI 생성·편집 작품은 7일에 2작품까지입니다.'; end if;
  new.created := now_ms(); new.upd := new.created; new.ch_count := 0;
  return new;
end $$;
create trigger work_before_insert before insert on public.works for each row execute function public.trg_work_before_insert();

-- 집필 중 작품에 '이어 올리는' 회차: 하루 3개 (AI 생성·편집 작품은 1개).
-- 작품 등록 후 1시간 안에 올리는 분량(이미 써둔 원고)과 완결작은 제한하지 않습니다.
create or replace function public.trg_chapter_before_insert() returns trigger language plpgsql security definer set search_path = public as $$
declare w works; cap int; used int;
begin
  select * into w from works where id = new.work_id;
  if w.id is null or w.author_id is distinct from auth.uid() then raise exception 'not_author'; end if;
  new.t := now_ms();
  if w.status = 'ongoing' and new.t > w.created + 3600000 then
    cap := case when w.ai = 'gen' then 1 else 3 end;
    select count(*) into used from chapters c join works x on x.id = c.work_id
     where x.author_id = w.author_id and x.status = 'ongoing' and c.t >= day_start_ms() and c.t > x.created + 3600000
       and ((w.ai = 'gen') = (x.ai = 'gen'));
    if used >= cap then raise exception 'quota_chapter_day: 오늘 이어 올릴 수 있는 회차를 모두 썼어요 (하루 % 회차).', cap; end if;
  end if;
  return new;
end $$;
create trigger chapter_before_insert before insert on public.chapters for each row execute function public.trg_chapter_before_insert();

create or replace function public.trg_chapter_count() returns trigger language plpgsql security definer set search_path = public as $$
declare wid text := coalesce(new.work_id, old.work_id);
begin
  update works set ch_count = (select count(*) from chapters where work_id = wid), upd = now_ms() where id = wid;
  return null;
end $$;
create trigger chapter_count after insert or delete on public.chapters for each row execute function public.trg_chapter_count();

-- ---------- RPC ----------
-- 모의 결제: 가격은 클라이언트가 아니라 works 테이블 값을 씁니다.
-- 실제 결제를 붙일 때는 이 함수를 PG 결제 승인(웹훅/Edge Function) 뒤에만 호출되도록 바꾸세요.
create or replace function public.purchase_work(p_work text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  insert into sales (id, work_id, user_id, price, t)
  select id || '_' || auth.uid()::text, id, auth.uid(), price, now_ms() from works where id = p_work and author_id <> auth.uid()
  on conflict (work_id, user_id) do nothing;
end $$;

create or replace function public.my_usage() returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'works',    (select count(*) from works where author_id = auth.uid() and created >= day_start_ms()),
    'genWorks', (select count(*) from works where author_id = auth.uid() and ai = 'gen' and created >= now_ms() - 7*86400000),
    'ch',       (select count(*) from chapters c join works x on x.id = c.work_id where x.author_id = auth.uid() and x.status = 'ongoing' and c.t >= day_start_ms() and c.t > x.created + 3600000 and x.ai <> 'gen'),
    'genCh',    (select count(*) from chapters c join works x on x.id = c.work_id where x.author_id = auth.uid() and x.status = 'ongoing' and c.t >= day_start_ms() and c.t > x.created + 3600000 and x.ai = 'gen'))
$$;

-- 목록용: 작품 + 집계 (구매자 개인 정보 없이 숫자만 공개)
create view public.works_view as
  select w.*,
    (select count(*) from public.sales   s where s.work_id = w.id) as sales_count,
    (select count(*) from public.reports r where r.work_id = w.id) as report_count,
    (select count(*) from public.favs    f where f.work_id = w.id) as fav_count
  from public.works w;

-- ---------- RLS ----------
alter table public.profiles       enable row level security;
alter table public.works          enable row level security;
alter table public.chapters       enable row level security;
alter table public.chapter_bodies enable row level security;
alter table public.sales          enable row level security;
alter table public.comments       enable row level security;
alter table public.clikes         enable row level security;
alter table public.reports        enable row level security;
alter table public.favs           enable row level security;

create policy profiles_read   on public.profiles for select using (true);
create policy profiles_insert on public.profiles for insert with check (id = auth.uid());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy works_read   on public.works for select using (true);
create policy works_insert on public.works for insert with check (author_id = auth.uid());
create policy works_update on public.works for update using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy works_delete on public.works for delete using (author_id = auth.uid());

create policy chapters_read   on public.chapters for select using (true);
create policy chapters_insert on public.chapters for insert with check (public.is_work_author(work_id));
create policy chapters_update on public.chapters for update using (public.is_work_author(work_id)) with check (public.is_work_author(work_id));
create policy chapters_delete on public.chapters for delete using (public.is_work_author(work_id));

create policy bodies_read on public.chapter_bodies for select
  using (public.is_free_chapter(chapter_id) or public.owns_work((select work_id from public.chapters where id = chapter_id)));
create policy bodies_write on public.chapter_bodies for all
  using      (public.is_work_author((select work_id from public.chapters where id = chapter_id)))
  with check (public.is_work_author((select work_id from public.chapters where id = chapter_id)));

create policy sales_read on public.sales for select using (user_id = auth.uid() or public.is_work_author(work_id));
-- sales에는 insert 정책이 없습니다: purchase_work() 로만 기록됩니다.

create policy comments_read   on public.comments for select using (true);
create policy comments_insert on public.comments for insert with check (user_id = auth.uid());
create policy comments_update on public.comments for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy comments_delete on public.comments for delete using (user_id = auth.uid());

create policy clikes_read   on public.clikes for select using (true);
create policy clikes_insert on public.clikes for insert with check (user_id = auth.uid());
create policy clikes_delete on public.clikes for delete using (user_id = auth.uid());

create policy reports_read   on public.reports for select using (user_id = auth.uid());
create policy reports_insert on public.reports for insert with check (user_id = auth.uid());

create policy favs_read   on public.favs for select using (user_id = auth.uid());
create policy favs_insert on public.favs for insert with check (user_id = auth.uid());
create policy favs_delete on public.favs for delete using (user_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select on public.works_view, public.works, public.chapters, public.chapter_bodies, public.comments, public.clikes, public.profiles to anon, authenticated;
grant select on public.sales, public.reports, public.favs to authenticated;
grant insert, update, delete on public.works, public.chapters, public.chapter_bodies, public.comments, public.clikes, public.reports, public.favs to authenticated;
grant insert, update on public.profiles to authenticated;
grant execute on function public.purchase_work(text), public.my_usage() to authenticated;
revoke execute on function public.purchase_work(text) from anon;

-- 실시간 갱신(Supabase에서만): 새 글·댓글이 다른 사람 화면에 바로 반영됩니다.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.works, public.chapters, public.comments, public.clikes, public.sales, public.favs, public.reports;
  end if;
end $$;
