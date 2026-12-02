-- Ringkasan kalender publik; tidak mengembalikan data pribadi pelanggan.
create or replace function public.get_booking_calendar(p_start_date date, p_days integer default 31)
returns table(booking_date date, available_slots integer)
language sql stable security definer set search_path = ''
as $$
 with requested_days as (
  select (p_start_date + g.day_offset)::date as day
  from generate_series(0,least(greatest(coalesce(p_days,31),1),31)-1) g(day_offset)
  where p_start_date is not null and p_start_date <= ((now() at time zone 'Asia/Jakarta')::date+90)
 ), candidate_slots as (
  select d.day,make_time(h.hour_no,0,0) slot_start
  from requested_days d cross join generate_series(7,22) h(hour_no)
  where d.day >= (now() at time zone 'Asia/Jakarta')::date
   and d.day <= (now() at time zone 'Asia/Jakarta')::date+90
   and (d.day > (now() at time zone 'Asia/Jakarta')::date or make_time(h.hour_no,0,0) > (now() at time zone 'Asia/Jakarta')::time)
 )
 select c.day,count(*) filter(where not exists(
  select 1 from public.bookings b where b.booking_date=c.day and b.status in ('pending','confirmed')
   and (b.status='confirmed' or b.expires_at>now())
   and b.start_time<c.slot_start+interval '1 hour'
   and b.start_time+make_interval(hours=>b.duration_hours)>c.slot_start
 ))::integer
 from candidate_slots c group by c.day order by c.day;
$$;
revoke all on function public.get_booking_calendar(date,integer) from public;
grant execute on function public.get_booking_calendar(date,integer) to anon,authenticated;
