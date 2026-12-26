-- دفتر الأيام: حد 50 صورة لكل مستخدم، يطبّقه الخادم على الإضافات الجديدة فقط (لا يحذف أي صورة موجودة)
create or replace function public.diary_photo_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('diary_photos:' || new.user_id::text));
  -- إعادة إرسال صورة محفوظة بالفعل ليست صورة جديدة
  if not exists (select 1 from public.diary_photos where id = new.id)
     and (select count(*) from public.diary_photos where user_id = new.user_id) >= 50 then
    raise exception 'وصلت إلى الحد الأقصى (50 صورة)' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.diary_photo_limit() from public, anon, authenticated;
drop trigger if exists diary_photo_limit on public.diary_photos;
create trigger diary_photo_limit before insert on public.diary_photos for each row execute function public.diary_photo_limit();
