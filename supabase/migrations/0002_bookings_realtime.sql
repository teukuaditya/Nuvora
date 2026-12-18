-- Aktifkan realtime untuk bookings agar dashboard menerima booking baru tanpa refresh.
do $$
begin
  alter publication supabase_realtime add table public.bookings;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

alter table public.bookings replica identity full;
