-- 목구멍 삼겹살 POS · Supabase 스키마 (7단계 뼈대, 실제 연결 전 검토용)
-- Supabase 프로젝트(Singapore 지역) → SQL Editor 에 통째로 붙여 실행한다.
--
-- 구조
--   stores   : 매장 (지금은 수라바야 1곳, 나중에 지점이 늘어도 그대로)
--   members  : 누가(auth 사용자) 어느 매장에서 어떤 역할인지
--                device  = 매장 POS 기기 계정 (자기 매장 줄 쓰기)
--                owner   = 사장 (자기 매장 전부 읽기)
--                remote  = 한국 원격 열람 (직원 · 감사 기록 빼고 읽기)
--                tax     = 세무 담당 (tax_sales 뷰만, 매출 · 세금만)
--   pos_rows : 매장 기기 IndexedDB 의 모든 줄 (tbl = 저장공간 이름, data = 그 줄 JSON)
--   tax_sales: 세무용 뷰 (결제 완료 · 취소 주문의 금액 · 세금 · 결제 수단만)
--
-- 원칙
--   * 권한은 화면이 아니라 여기(RLS)에서 막는다.
--   * 기기는 지우지 않는다: 삭제도 deleted=true 로 올라온다. 서버에서 줄을 지우는 정책은 없다.
--   * service_role 키는 앱에 절대 넣지 않는다. 앱에는 anon key 만.

create extension if not exists pgcrypto;

create table if not exists public.stores (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  user_id     uuid not null references auth.users(id) on delete cascade,
  store_id    uuid not null references public.stores(id) on delete cascade,
  role        text not null check (role in ('device', 'owner', 'remote', 'tax')),
  note        text,
  created_at  timestamptz not null default now(),
  primary key (user_id, store_id)
);

create table if not exists public.pos_rows (
  store_id       uuid not null references public.stores(id) on delete cascade,
  tbl            text not null,
  id             text not null,
  data           jsonb not null default '{}'::jsonb,
  business_date  text,                -- 'YYYYMMDD' (주문 · 매입 · 마감)
  deleted        boolean not null default false,
  device         text,
  updated_at     timestamptz not null default now(),
  server_at      timestamptz not null default now(),
  primary key (store_id, tbl, id)
);
create index if not exists pos_rows_date on public.pos_rows (store_id, tbl, business_date);

-- 서버 시각은 항상 서버가 찍는다
create or replace function public.pos_rows_touch() returns trigger language plpgsql as $$
begin new.server_at := now(); return new; end $$;
drop trigger if exists pos_rows_touch on public.pos_rows;
create trigger pos_rows_touch before insert or update on public.pos_rows
  for each row execute function public.pos_rows_touch();

-- 매출 기록은 고쳐질 때마다 이전 모습을 남긴다 (사장만 읽기, 누구도 고치거나 지울 수 없음)
create table if not exists public.pos_rows_history (
  hid         bigserial primary key,
  store_id    uuid not null,
  tbl         text not null,
  id          text not null,
  old_data    jsonb,
  old_deleted boolean,
  changed_at  timestamptz not null default now(),
  changed_by  uuid default auth.uid()
);
create or replace function public.pos_rows_keep_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.tbl in ('orders', 'order_items', 'payments', 'daily_closings', 'purchases')
     and (old.data is distinct from new.data or old.deleted is distinct from new.deleted) then
    insert into public.pos_rows_history (store_id, tbl, id, old_data, old_deleted)
    values (old.store_id, old.tbl, old.id, old.data, old.deleted);
  end if;
  return new;
end $$;
drop trigger if exists pos_rows_keep_history on public.pos_rows;
create trigger pos_rows_keep_history before update on public.pos_rows
  for each row execute function public.pos_rows_keep_history();

-- 내 역할 확인 도우미 (RLS 안에서 씀)
create or replace function public.has_role(p_store uuid, p_roles text[]) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m
                 where m.user_id = auth.uid() and m.store_id = p_store and m.role = any(p_roles));
$$;

alter table public.stores   enable row level security;
alter table public.members  enable row level security;
alter table public.pos_rows enable row level security;

-- stores: 구성원이면 매장 이름을 본다
drop policy if exists stores_read on public.stores;
create policy stores_read on public.stores for select
  using (public.has_role(id, array['device','owner','remote','tax']));

-- members: 자기 줄만 본다 (역할 확인용). 추가 · 변경은 대시보드(관리자)에서만
drop policy if exists members_self on public.members;
create policy members_self on public.members for select using (user_id = auth.uid());

-- pos_rows 쓰기: 매장 기기 계정만, 자기 매장에만
drop policy if exists rows_device_insert on public.pos_rows;
create policy rows_device_insert on public.pos_rows for insert
  with check (public.has_role(store_id, array['device']));
drop policy if exists rows_device_update on public.pos_rows;
create policy rows_device_update on public.pos_rows for update
  using (public.has_role(store_id, array['device']))
  with check (public.has_role(store_id, array['device']));
-- 기기는 upsert 를 위해 자기 매장 줄을 읽을 수 있어야 한다
drop policy if exists rows_device_read on public.pos_rows;
create policy rows_device_read on public.pos_rows for select
  using (public.has_role(store_id, array['device']));

-- pos_rows 읽기: 사장은 전부, 원격 열람은 직원 · 감사 기록 제외
drop policy if exists rows_owner_read on public.pos_rows;
create policy rows_owner_read on public.pos_rows for select
  using (public.has_role(store_id, array['owner']));
drop policy if exists rows_remote_read on public.pos_rows;
create policy rows_remote_read on public.pos_rows for select
  using (public.has_role(store_id, array['remote']) and tbl not in ('staff', 'audit_log', 'sync_outbox'));
alter table public.pos_rows_history enable row level security;
drop policy if exists hist_owner_read on public.pos_rows_history;
create policy hist_owner_read on public.pos_rows_history for select
  using (public.has_role(store_id, array['owner']));
-- 세무 담당은 pos_rows 정책이 없으므로 한 줄도 읽지 못한다. 아래 뷰만 쓴다.

-- 세무용 뷰: 매출 · 세금 · 결제 수단만. 뷰 안에서 역할을 직접 확인한다 (owner · tax)
create or replace view public.tax_sales with (security_barrier = true) as
select
  o.store_id,
  o.data->>'business_date'                      as business_date,
  o.data->>'order_no'                           as order_no,
  (o.data->>'closed_at')::bigint                as closed_at,
  o.data->>'status'                             as status,
  o.data->>'channel'                            as channel,
  o.data->>'table_no'                           as table_no,
  coalesce((o.data->>'subtotal')::numeric, 0)       as subtotal,
  coalesce((o.data->>'discount_total')::numeric, 0) as discount_total,
  coalesce((o.data->>'service_total')::numeric, 0)  as service_total,
  coalesce((o.data->>'tax_total')::numeric, 0)      as tax_total,
  coalesce((o.data->>'rounding_adj')::numeric, 0)   as rounding_adj,
  coalesce((o.data->>'grand_total')::numeric, 0)    as grand_total,
  (select string_agg((p.data->>'method') || coalesce(' ' || nullif(p.data->>'bank', ''), '') || ' ' || (p.data->>'amount'), ' / ')
     from public.pos_rows p
    where p.store_id = o.store_id and p.tbl = 'payments' and not p.deleted
      and p.data->>'order_id' = o.id and coalesce(p.data->>'status', '') <> 'voided') as pay_text,
  s.data->>'store_name_id'                      as store_name,
  s.data->>'tax_id'                             as tax_id,
  s.data->>'tax_label'                          as tax_label,
  coalesce((s.data->>'tax_rate_bp')::int, 1000) as tax_rate_bp
from public.pos_rows o
left join public.pos_rows s on s.store_id = o.store_id and s.tbl = 'settings' and s.id = 'app'
where o.tbl = 'orders' and not o.deleted
  and o.data->>'status' in ('paid', 'voided')
  and public.has_role(o.store_id, array['owner', 'tax']);

-- 뷰는 만든 사람 권한으로 돌므로, 위 where 의 has_role 이 실제 차단이다
revoke all on public.tax_sales from anon;
grant select on public.tax_sales to authenticated;

-- 표 권한 (프로젝트를 "새 표 자동 공개" 끔으로 만들었으므로 필요한 것만 직접 연다. 실제 차단은 위 RLS)
--   anon(로그인 안 한 손님)은 표를 하나도 못 연다. 손님은 아래 qr_* 함수만.
revoke all on public.stores, public.members, public.pos_rows, public.pos_rows_history from anon;
grant select on public.stores, public.members to authenticated;
grant select, insert, update on public.pos_rows to authenticated;
grant select on public.pos_rows_history to authenticated;
grant execute on function public.has_role(uuid, text[]) to authenticated;

-- 처음 한 번: 매장과 계정 연결 (대시보드 SQL Editor 에서, 계정을 Authentication 에서 먼저 만든 뒤)
-- insert into public.stores (name) values ('Mokgumeong Samgyeopsal Surabaya') returning id;
-- insert into public.members (user_id, store_id, role) values
--   ('<POS 기기 계정 uuid>', '<매장 uuid>', 'device'),
--   ('<사장 계정 uuid>',     '<매장 uuid>', 'owner'),
--   ('<원격 열람 계정 uuid>', '<매장 uuid>', 'remote'),
--   ('<세무 담당 계정 uuid>', '<매장 uuid>', 'tax');

-- =====================================================================
-- 8단계: 테이블 QR 주문
--   손님은 로그인하지 않는다. 표를 직접 읽고 쓰지 못하고, 아래 함수 3개만 부른다.
--   함수가 매장 설정(pos_rows settings 줄)의 테이블 토큰을 확인한다. 토큰이 틀리면 아무것도 주지 않는다.
--   요청은 "요청"일 뿐: 매장 기기(device)가 받기 · 거절한다. 가격은 매장 POS 가 다시 계산한다.
-- =====================================================================
create table if not exists public.qr_requests (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores(id) on delete cascade,
  table_no    int  not null,
  kind        text not null default 'order' check (kind in ('order', 'call')),
  items       jsonb not null default '[]'::jsonb,
  note        text not null default '',
  lang        text not null default 'id',
  est_total   numeric not null default 0,
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'done', 'expired')),
  reason      text not null default '',
  order_id    text,
  created_at  timestamptz not null default now(),
  handled_at  timestamptz
);
create index if not exists qr_requests_pending on public.qr_requests (store_id, status, created_at);
alter table public.qr_requests enable row level security;

-- 매장 기기: 자기 매장 요청 읽기 · 처리 결과 바꾸기 (지우기 없음). 사장은 읽기만
drop policy if exists qr_device_read on public.qr_requests;
create policy qr_device_read on public.qr_requests for select using (public.has_role(store_id, array['device', 'owner']));
drop policy if exists qr_device_update on public.qr_requests;
create policy qr_device_update on public.qr_requests for update
  using (public.has_role(store_id, array['device'])) with check (public.has_role(store_id, array['device']));
-- 손님이 고칠 수 있는 칸은 없다: 기기도 status · reason · order_id · handled_at 만
revoke update on public.qr_requests from authenticated;
grant select on public.qr_requests to authenticated;
grant update (status, reason, order_id, handled_at) on public.qr_requests to authenticated;

-- 토큰 확인 도우미: 결과 'ok' | 'off' | 'badqr' | 'notopen'
create or replace function public.qr_check(p_store uuid, p_table int, p_token text) returns text
  language plpgsql stable security definer set search_path = public as $$
declare s jsonb;
begin
  select data into s from pos_rows where store_id = p_store and tbl = 'settings' and id = 'app' and not deleted;
  if s is null or coalesce((s->'qr'->>'enabled')::boolean, false) = false then return 'off'; end if;
  if p_token is null or length(p_token) < 8 or (s->'qr'->'tokens'->>p_table::text) is distinct from p_token then return 'badqr'; end if;
  if coalesce((s->'qr'->>'only_open')::boolean, true) and not exists (
       select 1 from pos_rows o where o.store_id = p_store and o.tbl = 'orders' and not o.deleted
         and o.data->>'status' = 'open' and (o.data->>'table_no') = p_table::text) then
    return 'notopen';
  end if;
  return 'ok';
end $$;

-- 손님: 메뉴 (판매 중인 것만, 원가 · 내부 칸 없이)
create or replace function public.qr_menu(p_store uuid, p_table int, p_token text) returns jsonb
  language plpgsql stable security definer set search_path = public as $$
declare chk text; s jsonb;
begin
  chk := qr_check(p_store, p_table, p_token);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'why', chk); end if;
  select data into s from pos_rows where store_id = p_store and tbl = 'settings' and id = 'app';
  return jsonb_build_object('ok', true,
    'settings', jsonb_build_object('store_name', s->'store_name', 'store_name_id', s->'store_name_id', 'tax_label', s->'tax_label',
      'tax_rate_bp', s->'tax_rate_bp', 'tax_inclusive', s->'tax_inclusive', 'service_rate_bp', s->'service_rate_bp',
      'rounding', s->'rounding'),
    'categories', coalesce((select jsonb_agg(data - 'created_at' - 'updated_at') from pos_rows where store_id = p_store and tbl = 'categories' and not deleted), '[]'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', data->'id', 'category_id', data->'category_id', 'name_ko', data->'name_ko',
        'name_id', data->'name_id', 'price', data->'price', 'sold_out', data->'sold_out', 'active', data->'active', 'sort_order', data->'sort_order',
        'qr_hidden', data->'qr_hidden'))
      from pos_rows where store_id = p_store and tbl = 'menu_items' and not deleted and coalesce((data->>'active')::boolean, true)), '[]'),
    'groups', coalesce((select jsonb_agg(data) from pos_rows where store_id = p_store and tbl = 'option_groups' and not deleted), '[]'),
    'options', coalesce((select jsonb_agg(data) from pos_rows where store_id = p_store and tbl = 'options' and not deleted), '[]'));
end $$;

-- 손님: 주문 · 직원 호출 보내기 (줄 30개, 수량 20, 테이블당 대기 3건 제한)
create or replace function public.qr_submit(p_store uuid, p_table int, p_token text, p_kind text, p_items jsonb,
                                            p_note text, p_lang text, p_est numeric) returns jsonb
  language plpgsql volatile security definer set search_path = public as $$
declare chk text; nid uuid; k text;
begin
  chk := qr_check(p_store, p_table, p_token);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'why', chk); end if;
  k := case when p_kind = 'call' then 'call' else 'order' end;
  p_items := coalesce(p_items, '[]'::jsonb);   -- 비어 오면 빈 배열로 (아래 검사가 null 로 빠져나가지 않게)
  if k = 'order' and (jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0) then
    return jsonb_build_object('ok', false, 'why', 'empty'); end if;
  if jsonb_typeof(p_items) = 'array' and (jsonb_array_length(p_items) > 30 or exists (
       select 1 from jsonb_array_elements(p_items) e where coalesce((e->>'qty')::int, 0) not between 1 and 20)) then
    return jsonb_build_object('ok', false, 'why', 'empty'); end if;
  if (select count(*) from qr_requests where store_id = p_store and table_no = p_table and status = 'pending') >= 3 then
    return jsonb_build_object('ok', false, 'why', 'toomany'); end if;
  insert into qr_requests (store_id, table_no, kind, items, note, lang, est_total)
  values (p_store, p_table, k, case when k = 'call' then '[]'::jsonb else p_items end,
          left(coalesce(p_note, ''), 120), left(coalesce(p_lang, 'id'), 2), coalesce(p_est, 0))
  returning id into nid;
  return jsonb_build_object('ok', true, 'id', nid);
end $$;

-- 손님: 내가 보낸 요청의 상태만 (같은 테이블 토큰일 때)
create or replace function public.qr_status(p_store uuid, p_table int, p_token text, p_ids uuid[]) returns jsonb
  language plpgsql stable security definer set search_path = public as $$
begin
  if qr_check(p_store, p_table, p_token) not in ('ok', 'notopen') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'status', status, 'reason', reason))
    from qr_requests where store_id = p_store and table_no = p_table and id = any(p_ids)), '[]'::jsonb);
end $$;

-- 손님(anon)은 함수만 부를 수 있다
revoke all on public.qr_requests from anon;
revoke execute on function public.qr_check(uuid, int, text) from anon, authenticated, public;
grant execute on function public.qr_menu(uuid, int, text) to anon;
grant execute on function public.qr_submit(uuid, int, text, text, jsonb, text, text, numeric) to anon;
grant execute on function public.qr_status(uuid, int, text, uuid[]) to anon;
