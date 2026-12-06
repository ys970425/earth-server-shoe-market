-- 지구 서버 신발 시장 — Supabase 표 구조와 동시성 함수
-- 이 파일은 "작성만" 한다. 실제로 실행하거나 연결하지 않는다.
-- app의 js/store.js 는 backend.mode === 'supabase' 일 때
--   rpc('mh_market_action', { p_action, p_payload })
-- 를 부르도록 연결부만 만들어 두었다.
--
-- 설계 요점
--  * 돈·재고·투표는 mh_market_action() 함수 하나가 트랜잭션 안에서 처리한다.
--  * mh_settings 행을 FOR UPDATE로 잠가 같은 순간의 요청을 차례로 처리한다.
--  * 잔액 부족, 재고 초과 판매, 중복 투표를 함수 안에서 막는다.
--  * 표에는 CHECK 제약을 함께 둔다.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- 설정
create table if not exists public.mh_settings (
  id integer primary key default 1 check (id = 1),
  admin_password_hash text not null default crypt('1234', gen_salt('bf')), -- [임시값] 실행 전에 바꾸세요
  current_round integer not null default 1 check (current_round between 1 and 3),
  round_phase text not null default 'craft' check (round_phase in ('craft', 'market', 'result')),
  env_public boolean not null default false,
  earth_gauge numeric(5,2) not null default 28 check (earth_gauge between 0 and 100),
  expected_gauge numeric(5,2) not null default 28,
  updated_at timestamptz not null default now()
);
insert into public.mh_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------- 모둠
create table if not exists public.mh_teams (
  id integer primary key check (id between 1 and 6),
  name text not null,
  color text not null default '#67e8f9',
  money numeric(12,2) not null default 600 check (money >= 0), -- [임시값] 초기 자본
  leader_student_id uuid,
  principle text not null default '',
  logo_data text,
  layout jsonb not null default '{"items":{}}'::jsonb,
  cart jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
insert into public.mh_teams (id, name) values
  (1, '1모둠'), (2, '2모둠'), (3, '3모둠'), (4, '4모둠'), (5, '5모둠'), (6, '6모둠')
on conflict (id) do nothing;

-- ---------------------------------------------------------------- 학생 / 기기
create table if not exists public.mh_students (
  id uuid primary key default gen_random_uuid(),
  team_id integer not null references public.mh_teams(id) on delete cascade,
  name text not null,
  gender text check (gender in ('male', 'female')),
  created_at timestamptz not null default now(),
  unique (team_id, name)
);

create table if not exists public.mh_devices (
  device_id text primary key,
  student_id uuid not null references public.mh_students(id) on delete cascade,
  team_id integer not null references public.mh_teams(id) on delete cascade,
  updated_at timestamptz not null default now()
);

alter table public.mh_teams
  drop constraint if exists mh_teams_leader_fk;
alter table public.mh_teams
  add constraint mh_teams_leader_fk
  foreign key (leader_student_id) references public.mh_students(id) on delete set null;

-- ---------------------------------------------------------------- 재료
-- js/data.js 의 재료 24개와 같은 값. [임시값] 가격·환경점수.
create table if not exists public.mh_materials (
  id text primary key,
  part text not null check (part in ('sole', 'body', 'insole', 'lace')),
  grade text not null check (grade in ('basic', 'recycle', 'eco')),
  name text not null,
  price integer not null check (price >= 0),
  env_score integer not null check (env_score >= 0),
  unlock_round integer not null default 1 check (unlock_round between 1 and 3)
);
insert into public.mh_materials (id, part, grade, name, price, env_score, unlock_round) values
  ('sole_rubber',      'sole',   'basic',   '고무밑창',       25,  5, 1),
  ('sole_plastic',     'sole',   'basic',   '플라스틱밑창',   18,  3, 1),
  ('body_cotton',      'body',   'basic',   '면직물',         35,  8, 1),
  ('body_syn',         'body',   'basic',   '합성가죽',       30,  4, 1),
  ('insole_sponge',    'insole', 'basic',   '스펀지깔창',     15,  4, 1),
  ('insole_paper',     'insole', 'basic',   '종이깔창',       12,  6, 1),
  ('lace_cotton',      'lace',   'basic',   '면끈',           10,  6, 1),
  ('lace_poly',        'lace',   'basic',   '폴리에스터끈',    8,  3, 1),
  ('sole_regum',       'sole',   'recycle', '재생고무밑창',   50, 18, 2),
  ('sole_tire',        'sole',   'recycle', '폐타이어밑창',   60, 22, 2),
  ('body_canvas',      'body',   'recycle', '재활용캔버스',   55, 20, 2),
  ('body_pet',         'body',   'recycle', '폐페트병원단',   58, 22, 2),
  ('insole_refoam',    'insole', 'recycle', '재활용스펀지',   35, 15, 2),
  ('insole_wastepaper','insole', 'recycle', '폐지압축깔창',   30, 18, 2),
  ('lace_recycle',     'lace',   'recycle', '재활용면끈',     28, 16, 2),
  ('lace_net',         'lace',   'recycle', '폐그물끈',       32, 20, 2),
  ('sole_natural',     'sole',   'eco',     '천연고무밑창',   90, 32, 3),
  ('sole_cork',        'sole',   'eco',     '코르크밑창',    100, 36, 3),
  ('body_organic',     'body',   'eco',     '유기농면',       95, 34, 3),
  ('body_vegan',       'body',   'eco',     '식물성가죽',    110, 38, 3),
  ('insole_cork',      'insole', 'eco',     '코르크깔창',     70, 35, 3),
  ('insole_latex',     'insole', 'eco',     '천연라텍스깔창', 75, 33, 3),
  ('lace_bamboo',      'lace',   'eco',     '대나무섬유끈',   55, 30, 3),
  ('lace_organic',     'lace',   'eco',     '유기농면끈',     60, 34, 3)
on conflict (id) do update set
  part = excluded.part, grade = excluded.grade, name = excluded.name,
  price = excluded.price, env_score = excluded.env_score, unlock_round = excluded.unlock_round;

-- ---------------------------------------------------------------- 신발 / 거래 / 투표
create table if not exists public.mh_shoes (
  id uuid primary key default gen_random_uuid(),
  team_id integer not null references public.mh_teams(id) on delete cascade,
  type_id text not null check (type_id in ('sneakers', 'crocs', 'dress_m', 'dress_w')),
  parts jsonb not null,
  material_cost numeric(12,2) not null check (material_cost >= 0),
  cost numeric(12,2) not null check (cost >= 0),
  price numeric(12,2) not null check (price >= 0),
  env_score integer not null check (env_score >= 0),
  round integer not null check (round between 1 and 3),
  stock integer not null default 1 check (stock >= 0),
  sold boolean not null default false,
  sold_round integer,
  buyer_id uuid references public.mh_students(id) on delete set null,
  created_at timestamptz not null default now(),
  edited_round integer
);

create table if not exists public.mh_transactions (
  id uuid primary key default gen_random_uuid(),
  round integer not null check (round between 1 and 3),
  shoe_id uuid not null references public.mh_shoes(id) on delete cascade,
  seller_team_id integer not null references public.mh_teams(id),
  buyer_team_id integer not null references public.mh_teams(id),
  buyer_id uuid references public.mh_students(id) on delete set null,
  price numeric(12,2) not null,
  cost numeric(12,2) not null,
  profit numeric(12,2) not null,
  env_score integer not null,
  created_at timestamptz not null default now()
);
create index if not exists mh_transactions_round_idx on public.mh_transactions (round);
create index if not exists mh_transactions_seller_idx on public.mh_transactions (seller_team_id);

create table if not exists public.mh_votes (
  id uuid primary key default gen_random_uuid(),
  round integer not null check (round between 1 and 3),
  voter_id uuid not null references public.mh_students(id) on delete cascade,
  voter_team_id integer not null references public.mh_teams(id),
  team_id integer not null references public.mh_teams(id),
  created_at timestamptz not null default now(),
  unique (round, voter_id)
);

create table if not exists public.mh_rounds (
  round integer primary key check (round between 1 and 3),
  avg_env numeric(8,2),
  gauge_before numeric(5,2) not null,
  gauge_delta integer not null,
  gauge_after numeric(5,2) not null check (gauge_after between 0 and 100),
  movement boolean not null default false,
  summary jsonb not null default '{}'::jsonb,
  ended_at timestamptz not null default now()
);

create table if not exists public.mh_interventions (
  id uuid primary key default gen_random_uuid(),
  team_id integer not null references public.mh_teams(id) on delete cascade,
  amount numeric(12,2) not null,
  note text not null default '',
  auto boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.mh_movements (
  round integer primary key check (round between 1 and 3),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- 단일 트랜잭션 함수
-- purchase / vote / craft / citizen_movement 는 학생이 부를 수 있고,
-- subsidy / advance_round 는 교사만 불러야 한다.
-- 실제 운영에서는 auth.jwt() 의 교사 역할을 확인하는 조건을 꼭 추가한다.
create or replace function public.mh_market_action(p_action text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.mh_settings;
  v_round integer;
  v_team public.mh_teams;
  v_shoe public.mh_shoes;
  v_buyer public.mh_students;
  v_mat public.mh_materials;
  v_tx_id uuid;
  v_material_cost numeric := 0;
  v_env integer := 0;
  v_cost numeric := 0;
  v_price numeric := 0;
  v_part text;
  v_parts jsonb;
  v_avg numeric;
  v_delta integer;
  v_movement boolean;
  v_old_gauge numeric;
  v_new_gauge numeric;
  v_summary jsonb;
  v_next integer;
begin
  -- 설정 행을 잠가 동시 요청을 한 줄로 세운다.
  select * into v_settings from public.mh_settings where id = 1 for update;
  v_round := v_settings.current_round;

  -- ============================================================ 구매
  if p_action = 'purchase' then
    select * into v_shoe from public.mh_shoes
      where id = (p_payload->>'shoe_id')::uuid for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', '신발을 찾을 수 없어요.');
    end if;
    if v_shoe.sold or v_shoe.stock <= 0 then
      return jsonb_build_object('ok', false, 'error', '방금 팔린 신발이에요.');
    end if;
    select * into v_buyer from public.mh_students
      where id = (p_payload->>'buyer_id')::uuid;
    if not found then
      return jsonb_build_object('ok', false, 'error', '구매자를 찾을 수 없어요.');
    end if;
    if v_buyer.team_id = v_shoe.team_id then
      return jsonb_build_object('ok', false, 'error', '우리 모둠 신발은 살 수 없어요.');
    end if;

    update public.mh_shoes
      set stock = stock - 1,
          sold = (stock - 1 <= 0),
          sold_round = v_round,
          buyer_id = v_buyer.id
      where id = v_shoe.id;

    insert into public.mh_transactions
      (round, shoe_id, seller_team_id, buyer_team_id, buyer_id, price, cost, profit, env_score)
      values
      (v_round, v_shoe.id, v_shoe.team_id, v_buyer.team_id, v_buyer.id,
       v_shoe.price, v_shoe.cost, v_shoe.price - v_shoe.cost, v_shoe.env_score)
      returning id into v_tx_id;

    update public.mh_teams
      set money = money + v_shoe.price
      where id = v_shoe.team_id;

    return jsonb_build_object('ok', true, 'transaction_id', v_tx_id);
  end if;

  -- ============================================================ 투표
  if p_action = 'vote' then
    select * into v_buyer from public.mh_students
      where id = (p_payload->>'voter_id')::uuid;
    if not found then
      return jsonb_build_object('ok', false, 'error', '학생을 찾을 수 없어요.');
    end if;
    select * into v_team from public.mh_teams
      where id = (p_payload->>'team_id')::int;
    if not found then
      return jsonb_build_object('ok', false, 'error', '모둠을 찾을 수 없어요.');
    end if;
    if v_team.id = v_buyer.team_id then
      return jsonb_build_object('ok', false, 'error', '우리 모둠에는 투표할 수 없어요.');
    end if;
    begin
      insert into public.mh_votes (round, voter_id, voter_team_id, team_id)
      values (v_round, v_buyer.id, v_buyer.team_id, v_team.id);
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'error', '이번 차수에는 이미 투표했어요.');
    end;
    return jsonb_build_object('ok', true);
  end if;

  -- ============================================================ 제작
  if p_action = 'craft' then
    if v_round >= 3 then
      return jsonb_build_object('ok', false, 'error', '3차 시장에서는 디자인만 바꿀 수 있어요.');
    end if;
    v_parts := p_payload->'parts';
    if v_parts is null or jsonb_typeof(v_parts) <> 'object' then
      return jsonb_build_object('ok', false, 'error', '재료를 골라 주세요.');
    end if;
    if coalesce(p_payload->>'type_id', '') not in ('sneakers', 'crocs', 'dress_m', 'dress_w') then
      return jsonb_build_object('ok', false, 'error', '신발 종류를 골라 주세요.');
    end if;

    foreach v_part in array array['sole', 'body', 'insole', 'lace'] loop
      select * into v_mat from public.mh_materials
        where id = (v_parts->>v_part)
          and part = v_part
          and unlock_round <= v_round;
      if not found then
        return jsonb_build_object('ok', false, 'error', v_part || ' 재료가 잠겨 있거나 없어요.');
      end if;
      v_material_cost := v_material_cost + v_mat.price;
      v_env := v_env + v_mat.env_score;
    end loop;

    v_cost := v_material_cost + 60;            -- [임시값] 제작비
    v_price := round(v_cost * 1.5);            -- [임시값] 판매가 = 원가 × 1.5

    select * into v_team from public.mh_teams
      where id = (p_payload->>'team_id')::int for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', '모둠을 찾을 수 없어요.');
    end if;
    if v_team.money < v_cost then
      return jsonb_build_object('ok', false, 'error', '잔액이 부족해요.');
    end if;

    update public.mh_teams set money = money - v_cost where id = v_team.id;

    insert into public.mh_shoes
      (team_id, type_id, parts, material_cost, cost, price, env_score, round)
      values
      (v_team.id, p_payload->>'type_id', v_parts, v_material_cost, v_cost, v_price, v_env, v_round)
      returning id into v_tx_id;

    return jsonb_build_object('ok', true, 'shoe_id', v_tx_id, 'cost', v_cost, 'price', v_price);
  end if;

  -- ============================================================ 3차 디자인 수정
  if p_action = 'design_edit' then
    if v_round <> 3 then
      return jsonb_build_object('ok', false, 'error', '디자인 수정은 3차 시장에서만 할 수 있어요.');
    end if;
    select * into v_shoe from public.mh_shoes
      where id = (p_payload->>'shoe_id')::uuid for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', '신발을 찾을 수 없어요.');
    end if;
    if v_shoe.sold then
      return jsonb_build_object('ok', false, 'error', '이미 팔린 신발은 고칠 수 없어요.');
    end if;
    v_parts := p_payload->'parts';
    if v_parts is null or jsonb_typeof(v_parts) <> 'object' then
      return jsonb_build_object('ok', false, 'error', '재료를 골라 주세요.');
    end if;
    if coalesce(p_payload->>'type_id', '') not in ('sneakers', 'crocs', 'dress_m', 'dress_w') then
      return jsonb_build_object('ok', false, 'error', '신발 종류를 골라 주세요.');
    end if;

    v_material_cost := 0;
    v_env := 0;
    foreach v_part in array array['sole', 'body', 'insole', 'lace'] loop
      select * into v_mat from public.mh_materials
        where id = (v_parts->>v_part)
          and part = v_part
          and unlock_round <= v_round;
      if not found then
        return jsonb_build_object('ok', false, 'error', v_part || ' 재료가 잠겨 있거나 없어요.');
      end if;
      v_material_cost := v_material_cost + v_mat.price;
      v_env := v_env + v_mat.env_score;
    end loop;

    v_cost := v_material_cost + 60;
    v_price := round(v_cost * 1.5);

    select * into v_team from public.mh_teams
      where id = v_shoe.team_id for update;
    if v_team.money + (v_shoe.cost - v_cost) < 0 then
      return jsonb_build_object('ok', false, 'error', '재료 차액이 부족해요.');
    end if;
    update public.mh_teams
      set money = money + (v_shoe.cost - v_cost)
      where id = v_team.id;
    update public.mh_shoes
      set type_id = p_payload->>'type_id',
          parts = v_parts,
          material_cost = v_material_cost,
          cost = v_cost,
          price = v_price,
          env_score = v_env,
          edited_round = 3
      where id = v_shoe.id;

    return jsonb_build_object('ok', true, 'shoe_id', v_shoe.id, 'cost', v_cost, 'price', v_price);
  end if;

  -- ============================================================ 교사 지원금
  if p_action = 'subsidy' then
    select * into v_team from public.mh_teams
      where id = (p_payload->>'team_id')::int for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', '모둠을 찾을 수 없어요.');
    end if;
    if coalesce((p_payload->>'amount')::numeric, 0) <= 0 then
      return jsonb_build_object('ok', false, 'error', '금액이 올바르지 않아요.');
    end if;
    update public.mh_teams set money = money + (p_payload->>'amount')::numeric where id = v_team.id;
    insert into public.mh_interventions (team_id, amount, note, auto)
      values (v_team.id, (p_payload->>'amount')::numeric, coalesce(p_payload->>'note', ''), false);
    return jsonb_build_object('ok', true);
  end if;

  -- ============================================================ 시민운동
  if p_action = 'citizen_movement' then
    begin
      insert into public.mh_movements (round) values (v_round);
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'error', '이번 차수의 시민운동은 이미 일어났어요.');
    end;
    return jsonb_build_object('ok', true);
  end if;

  -- ============================================================ 차수 정산
  if p_action = 'advance_round' then
    select avg(env_score) into v_avg from public.mh_transactions where round = v_round;
    if v_avg is null then
      select avg(env_score) into v_avg from public.mh_shoes where round = v_round;
    end if;
    v_movement := exists (select 1 from public.mh_movements where round = v_round);
    if v_avg is null then
      v_delta := 0;
    else
      v_delta := round((v_avg - 50) / 15)::integer;     -- [임시값]
      if v_movement then v_delta := v_delta + 4; end if; -- [임시값]
    end if;

    v_old_gauge := v_settings.earth_gauge;
    v_new_gauge := greatest(0, least(100, v_old_gauge + v_delta));

    select jsonb_object_agg(t.id::text, jsonb_build_object(
      'sales', coalesce(x.sales, 0),
      'revenue', coalesce(x.revenue, 0),
      'profit', coalesce(x.profit, 0),
      'env', coalesce(x.env, 0)
    ))
    into v_summary
    from public.mh_teams t
    left join (
      select seller_team_id,
             count(*) as sales,
             sum(price) as revenue,
             sum(profit) as profit,
             sum(env_score) as env
      from public.mh_transactions
      where round = v_round
      group by seller_team_id
    ) x on x.seller_team_id = t.id;

    insert into public.mh_rounds
      (round, avg_env, gauge_before, gauge_delta, gauge_after, movement, summary)
      values
      (v_round, v_avg, v_old_gauge, v_delta, v_new_gauge, v_movement, coalesce(v_summary, '{}'::jsonb))
    on conflict (round) do update set
      avg_env = excluded.avg_env, gauge_before = excluded.gauge_before,
      gauge_delta = excluded.gauge_delta, gauge_after = excluded.gauge_after,
      movement = excluded.movement, summary = excluded.summary, ended_at = now();

    if v_round >= 3 then
      update public.mh_settings
        set earth_gauge = v_new_gauge, expected_gauge = v_new_gauge,
            round_phase = 'result', env_public = true, updated_at = now()
        where id = 1;
      return jsonb_build_object('ok', true, 'finished', true, 'round', v_round,
        'gauge_before', v_old_gauge, 'gauge_after', v_new_gauge, 'avg_env', v_avg, 'delta', v_delta);
    else
      v_next := v_round + 1;
      update public.mh_settings
        set current_round = v_next, round_phase = 'craft',
            earth_gauge = v_new_gauge, expected_gauge = v_new_gauge, updated_at = now()
        where id = 1;
      update public.mh_teams set money = money + 500;  -- [임시값] 자동 지원금
      insert into public.mh_interventions (team_id, amount, note, auto)
        select id, 500, '자동 지원금', true from public.mh_teams;
      return jsonb_build_object('ok', true, 'finished', false, 'round', v_next,
        'gauge_before', v_old_gauge, 'gauge_after', v_new_gauge, 'avg_env', v_avg, 'delta', v_delta);
    end if;
  end if;

  return jsonb_build_object('ok', false, 'error', '알 수 없는 요청이에요.');
end;
$$;

-- ---------------------------------------------------------------- 교사 비밀번호 설정
-- 현재 비밀번호를 함께 받아 확인한 뒤 바꾼다. (실제 운영에서는 교사 JWT 확인을 추가하세요.)
create or replace function public.mh_set_admin_password(p_new text, p_old text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if length(p_new) < 4 then
    raise exception '비밀번호는 4글자 이상이어야 합니다.';
  end if;
  if not exists (
    select 1 from public.mh_settings
    where id = 1 and admin_password_hash = crypt(p_old, admin_password_hash)
  ) then
    raise exception '현재 비밀번호가 맞지 않습니다.';
  end if;
  update public.mh_settings
    set admin_password_hash = crypt(p_new, gen_salt('bf')), updated_at = now()
    where id = 1;
end;
$$;

-- ---------------------------------------------------------------- 권한 / RLS
-- 읽기는 허용, 쓰기는 mh_market_action() 함수로만 한다.
alter table public.mh_settings      enable row level security;
alter table public.mh_teams         enable row level security;
alter table public.mh_students     enable row level security;
alter table public.mh_devices      enable row level security;
alter table public.mh_materials    enable row level security;
alter table public.mh_shoes        enable row level security;
alter table public.mh_transactions enable row level security;
alter table public.mh_votes        enable row level security;
alter table public.mh_rounds       enable row level security;
alter table public.mh_interventions enable row level security;
alter table public.mh_movements    enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'mh_settings','mh_teams','mh_students','mh_devices','mh_materials',
    'mh_shoes','mh_transactions','mh_votes','mh_rounds','mh_interventions','mh_movements'
  ] loop
    execute format('drop policy if exists %I on public.%I', 'read_all_' || t, t);
    execute format('create policy %I on public.%I for select using (true)', 'read_all_' || t, t);
    execute format('revoke insert, update, delete on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
  end loop;
end $$;

grant execute on function public.mh_market_action(text, jsonb) to anon, authenticated;
grant execute on function public.mh_set_admin_password(text, text) to anon, authenticated;

-- 실제 연결 순서(사람이 할 일)
-- 1) Supabase 프로젝트를 새로 만든다. (예전 주소·키는 쓰지 않는다)
-- 2) SQL 편집기에 이 파일을 붙여 실행한다.
-- 3) select public.mh_set_admin_password('새 비밀번호', '1234');
-- 4) js/store.js 의 backend.mode 를 'supabase' 로 바꾸고
--    backend.supabase.url 과 anonKey 를 새 프로젝트 값으로 채운다.
--    (anon key는 공개용 키이며, service_role 키는 절대 브라우저에 넣지 않는다.)
