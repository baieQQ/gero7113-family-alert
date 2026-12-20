-- 資料庫結構（Supabase / Postgres）。已套用在專案上，這份檔案留作紀錄。
-- 全部是示範用的假資料，沒有任何真人的個資。

create table public.readings (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  measured_at timestamptz not null default now(),
  kind text not null check (kind in ('bp','spo2','none')),
  sys int check (sys between 40 and 300),
  dia int check (dia between 20 and 200),
  spo2 int check (spo2 between 50 and 100),
  zone text not null check (zone in ('g','y','r','n')),
  source text not null default 'demo' check (char_length(source) <= 40)
);

create table public.family_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reading_id bigint not null references public.readings(id) on delete cascade,
  scenario text not null check (scenario in ('high','spo2','none','ok')),
  answers jsonb not null default '{}'::jsonb,
  advice_zone text not null check (advice_zone in ('g','y','r')),
  advice text not null check (char_length(advice) <= 300)
);
create index family_reports_reading_id_idx on public.family_reports(reading_id);

create table public.test_responses (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  version text not null check (version in ('a','b')),
  scenario text not null check (scenario in ('high','spo2','none','ok')),
  choice smallint not null check (choice between 0 and 4),
  seconds int not null check (seconds between 0 and 3600)
);

alter table public.readings enable row level security;
alter table public.family_reports enable row level security;
alter table public.test_responses enable row level security;

-- 金鑰只放在後端，瀏覽器不會直接連資料庫。只開讀取和新增，不能改也不能刪。
create policy "server can read readings" on public.readings for select to anon using (true);
create policy "server can add readings" on public.readings for insert to anon with check (source = 'demo');
create policy "server can read reports" on public.family_reports for select to anon using (true);
create policy "server can add reports" on public.family_reports for insert to anon with check (true);
create policy "server can read responses" on public.test_responses for select to anon using (true);
create policy "server can add responses" on public.test_responses for insert to anon with check (true);

-- 2026-12-15 會說話的插件：每次對話結束存一筆（agent.html → api/agent.js）
create table public.agent_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  flow text not null check (flow in ('high','ok','none','pill')),
  answers jsonb not null default '{}'::jsonb,
  red_flag boolean not null default false,
  zone text not null check (zone in ('g','y','r')),
  notified text[] not null default '{}',
  family_message text check (char_length(family_message) <= 600),
  hospital_message text check (char_length(hospital_message) <= 600),
  record text not null default '' check (char_length(record) <= 600),
  turns smallint not null default 0 check (turns between 0 and 50),
  model_turns smallint not null default 0 check (model_turns between 0 and 50)
);
alter table public.agent_events enable row level security;
create policy "server can read agent events" on public.agent_events for select to anon using (true);
create policy "server can add agent events" on public.agent_events for insert to anon with check (true);
