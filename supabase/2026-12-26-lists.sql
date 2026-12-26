-- دفتر الأيام: قائمتا «مطلوب شراء» و«يلزم عمل»، وصور البنود، وحذف المستخدم لبياناته
-- آمن لإعادة التشغيل، ولا يغيّر أي بيانات موجودة.
begin;

create table if not exists public.diary_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'buy' check (kind in ('buy', 'todo')),
  title text not null check (length(title) between 1 and 500),
  qty text, purpose text, place text, note text,
  before_kind text check (before_kind in ('ramadan', 'fitr', 'adha', 'date')),
  before_date date,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists diary_items_user on public.diary_items (user_id, done);
alter table public.diary_items enable row level security;
revoke all on public.diary_items from anon;
grant select, insert, update, delete on public.diary_items to authenticated;
drop policy if exists diary_items_own on public.diary_items;
create policy diary_items_own on public.diary_items for all to authenticated
  using (user_id = (select auth.uid()) and (select public.diary_is_member()))
  with check (user_id = (select auth.uid()) and (select public.diary_is_member()));

-- الصورة تتبع حدثًا في اليوميات أو بندًا في القوائم
alter table public.diary_photos add column if not exists item_id uuid references public.diary_items(id) on delete cascade;
alter table public.diary_photos alter column entry_id drop not null;
create index if not exists diary_photos_item on public.diary_photos (item_id);
alter table public.diary_photos drop constraint if exists diary_photos_owner_chk;
alter table public.diary_photos add constraint diary_photos_owner_chk check (num_nonnulls(entry_id, item_id) = 1) not valid;

-- حذف كل بيانات المستخدم الحالي من جداول الدفتر فقط (لا يمس حسابه ولا تطبيقات مشكاة الأخرى)
create or replace function public.diary_delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t text;
begin
  if me is null then raise exception 'not signed in'; end if;
  foreach t in array array['diary_photos', 'diary_occ', 'diary_items', 'diary_entries', 'diary_events', 'diary_lists', 'diary_categories', 'diary_push_subs', 'diary_settings'] loop
    if exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t and c.column_name = 'user_id') then
      execute format('delete from public.%I where user_id = $1', t) using me;
    end if;
  end loop;
end $$;
revoke all on function public.diary_delete_my_data() from public, anon;
grant execute on function public.diary_delete_my_data() to authenticated;

commit;
notify pgrst, 'reload schema';
