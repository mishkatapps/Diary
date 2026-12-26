-- احتياجاتي: «عندما أكون عند» (شخص أو محل)
alter table public.diary_items add column if not exists at_name text;
notify pgrst, 'reload schema';
