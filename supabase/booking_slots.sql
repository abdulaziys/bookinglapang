-- V35 ARENA: expose only occupied time ranges to public booking visitors.
-- This function intentionally returns no customer names, phone numbers, notes, or booking IDs.
create or replace function public.get_booked_slots(p_booking_date date)
returns table (start_time time, duration_hours integer, booking_status text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select b.start_time, b.duration_hours, b.status
  from public.bookings b
  where b.booking_date = p_booking_date
    and (
      b.status = 'confirmed'
      or (b.status = 'pending' and b.expires_at > now())
    )
  order by b.start_time;
$$;

revoke all on function public.get_booked_slots(date) from public;
grant execute on function public.get_booked_slots(date) to anon, authenticated;
