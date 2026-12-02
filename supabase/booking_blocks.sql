-- V35 ARENA: admin-managed schedule closures. Apply to the active Supabase project.
create table if not exists public.booking_blocks (
 id uuid primary key default gen_random_uuid(), booking_date date not null, start_time time not null,
 duration_hours integer not null check(duration_hours between 1 and 16),
 reason text not null check(char_length(trim(reason)) between 2 and 160),
 created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
 check(start_time >= time '07:00' and start_time < time '23:00'),
 check(start_time + make_interval(hours=>duration_hours) <= time '23:00'));
alter table public.booking_blocks enable row level security;
revoke all on public.booking_blocks from anon,authenticated;
grant select,insert,update,delete on public.booking_blocks to authenticated;
drop policy if exists "V35 admins manage booking blocks" on public.booking_blocks;
create policy "V35 admins manage booking blocks" on public.booking_blocks for all to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin')
with check (((select auth.jwt())->'app_metadata'->>'role')='admin');
create or replace function public.prevent_booking_during_block() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.booking_date::text,35));
 if exists(select 1 from public.booking_blocks x where x.booking_date=new.booking_date
  and x.start_time < new.start_time + make_interval(hours=>new.duration_hours)
  and x.start_time + make_interval(hours=>x.duration_hours) > new.start_time) then
  raise exception 'Jadwal ditutup oleh admin. Silakan pilih jam lain.';
 end if; return new;
end; $$;
revoke all on function public.prevent_booking_during_block() from public;
drop trigger if exists prevent_booking_during_block on public.bookings;
create trigger prevent_booking_during_block before insert on public.bookings for each row execute function public.prevent_booking_during_block();
create or replace function public.prevent_block_over_existing_booking() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.booking_date::text,35));
 if exists(select 1 from public.bookings b where b.booking_date=new.booking_date
  and b.status in ('pending','confirmed') and (b.status='confirmed' or b.expires_at>now())
  and b.start_time < new.start_time + make_interval(hours=>new.duration_hours)
  and b.start_time + make_interval(hours=>b.duration_hours) > new.start_time) then
  raise exception 'Tidak dapat menutup jadwal karena sudah ada booking aktif pada rentang tersebut.';
 end if; return new;
end; $$;
revoke all on function public.prevent_block_over_existing_booking() from public;
drop trigger if exists prevent_block_over_existing_booking on public.booking_blocks;
create trigger prevent_block_over_existing_booking before insert or update on public.booking_blocks for each row execute function public.prevent_block_over_existing_booking();
create or replace function public.get_booked_slots(p_booking_date date)
returns table(start_time time,duration_hours integer,booking_status text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select b.start_time,b.duration_hours,b.status from public.bookings b
 where b.booking_date=p_booking_date and (b.status='confirmed' or (b.status='pending' and b.expires_at>now()))
 union all select x.start_time,x.duration_hours,'blocked'::text from public.booking_blocks x where x.booking_date=p_booking_date
 order by 1;
$$;
revoke all on function public.get_booked_slots(date) from public;
grant execute on function public.get_booked_slots(date) to anon,authenticated;
create or replace function public.get_booking_calendar(p_start_date date,p_days integer default 31)
returns table(booking_date date,available_slots integer)
language sql stable security definer set search_path='' as $$
 with requested_days as (
  select (p_start_date+g.day_offset)::date as day
  from generate_series(0,least(greatest(coalesce(p_days,31),1),31)-1) as g(day_offset)
  where p_start_date is not null and p_start_date<=((now() at time zone 'Asia/Jakarta')::date+90)
 ), candidate_slots as (
  select d.day,make_time(h.hour_no,0,0) as slot_start
  from requested_days d cross join generate_series(7,22) as h(hour_no)
  where d.day >= (now() at time zone 'Asia/Jakarta')::date and d.day <= (now() at time zone 'Asia/Jakarta')::date+90
   and (d.day>(now() at time zone 'Asia/Jakarta')::date or make_time(h.hour_no,0,0)>(now() at time zone 'Asia/Jakarta')::time)
 )
 select c.day,count(*) filter(where
  not exists(select 1 from public.bookings b where b.booking_date=c.day and b.status in ('pending','confirmed')
   and (b.status='confirmed' or b.expires_at>now()) and b.start_time<c.slot_start+interval '1 hour'
   and b.start_time+make_interval(hours=>b.duration_hours)>c.slot_start)
  and not exists(select 1 from public.booking_blocks x where x.booking_date=c.day and x.start_time<c.slot_start+interval '1 hour'
   and x.start_time+make_interval(hours=>x.duration_hours)>c.slot_start)
 )::integer from candidate_slots c group by c.day order by c.day;
$$;
revoke all on function public.get_booking_calendar(date,integer) from public;
grant execute on function public.get_booking_calendar(date,integer) to anon,authenticated;
