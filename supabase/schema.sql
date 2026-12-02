-- V35 ARENA booking database (fresh install)
create extension if not exists pgcrypto;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (char_length(regexp_replace(customer_phone, '[^0-9]', '', 'g')) between 9 and 15),
  booking_date date not null,
  start_time time not null,
  duration_hours integer not null check (duration_hours between 1 and 3),
  price_per_hour integer not null check (price_per_hour in (250000, 300000)),
  total_price integer not null check (total_price = price_per_hour * duration_hours),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','dp_paid','paid','refunded')),
  notes text check (notes is null or char_length(notes) <= 500),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_date_status_idx on public.bookings (booking_date, status);
create index if not exists bookings_expires_at_idx on public.bookings (expires_at) where status = 'pending';

alter table public.bookings enable row level security;

drop policy if exists "V35 admins manage bookings" on public.bookings;
create policy "V35 admins manage bookings"
on public.bookings for all to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

revoke all on table public.bookings from anon, authenticated;
grant select, update on table public.bookings to authenticated;

create or replace function public.set_booking_updated_at()
returns trigger language plpgsql set search_path = pg_catalog
as $$ begin new.updated_at = now(); return new; end; $$;
revoke all on function public.set_booking_updated_at() from public;

drop trigger if exists set_bookings_updated_at on public.bookings;
create trigger set_bookings_updated_at before update on public.bookings
for each row execute function public.set_booking_updated_at();

create or replace function public.create_booking(
  p_customer_name text, p_customer_phone text, p_booking_date date,
  p_start_time time, p_duration_hours integer, p_notes text default null
)
returns table (booking_id uuid, booking_status text, price_per_hour integer, total_price integer)
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_end_time time;
  v_id uuid;
  v_price integer;
  v_phone text;
  v_jakarta_now timestamp;
begin
  v_jakarta_now := now() at time zone 'Asia/Jakarta';
  if p_customer_name is null or char_length(trim(p_customer_name)) not between 2 and 100 then
    raise exception 'Nama harus 2 sampai 100 karakter.';
  end if;
  v_phone := regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g');
  if char_length(v_phone) not between 9 and 15 then
    raise exception 'Nomor WhatsApp harus 9 sampai 15 digit.';
  end if;
  if p_booking_date is null or p_booking_date < v_jakarta_now::date then
    raise exception 'Tanggal booking tidak boleh lewat.';
  end if;
  if p_booking_date > v_jakarta_now::date + 90 then
    raise exception 'Booking hanya dapat dibuat maksimal 90 hari ke depan.';
  end if;
  if p_booking_date = v_jakarta_now::date and p_start_time <= v_jakarta_now::time then
    raise exception 'Jam yang dipilih sudah lewat. Pilih jam berikutnya.';
  end if;
  if p_duration_hours is null or p_duration_hours not between 1 and 3 then
    raise exception 'Durasi booking harus 1 sampai 3 jam.';
  end if;
  if p_start_time is null or p_start_time < time '07:00' or p_start_time >= time '23:00' then
    raise exception 'Jam mulai harus antara 07:00 dan 22:00.';
  end if;
  v_end_time := p_start_time + make_interval(hours => p_duration_hours);
  if v_end_time <= p_start_time or v_end_time > time '23:00' then
    raise exception 'Jam selesai maksimal pukul 23:00.';
  end if;
  if p_notes is not null and char_length(p_notes) > 500 then
    raise exception 'Catatan maksimal 500 karakter.';
  end if;
  v_price := case when p_start_time >= time '17:00' then 300000 else 250000 end;
  perform pg_advisory_xact_lock(hashtextextended(p_booking_date::text, 35));
  if exists (
    select 1 from public.bookings b
    where b.booking_date = p_booking_date and b.status in ('pending','confirmed')
      and (b.status = 'confirmed' or b.expires_at > now())
      and b.start_time < v_end_time
      and (b.start_time + make_interval(hours => b.duration_hours)) > p_start_time
  ) then
    raise exception 'Jadwal tersebut sudah terisi. Silakan pilih jam lain.';
  end if;
  insert into public.bookings (
    customer_name, customer_phone, booking_date, start_time,
    duration_hours, price_per_hour, total_price, notes
  ) values (
    trim(p_customer_name), v_phone, p_booking_date, p_start_time,
    p_duration_hours, v_price, v_price * p_duration_hours, nullif(trim(coalesce(p_notes, '')), '')
  ) returning id into v_id;
  return query select v_id, 'pending'::text, v_price, v_price * p_duration_hours;
end;
$$;
revoke all on function public.create_booking(text,text,date,time,integer,text) from public;
grant execute on function public.create_booking(text,text,date,time,integer,text) to anon;
