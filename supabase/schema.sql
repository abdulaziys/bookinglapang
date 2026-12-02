-- V35 ARENA: database booking + anti double-booking
-- Jalankan seluruh file ini di Supabase > SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (char_length(trim(customer_phone)) between 8 and 20),
  booking_date date not null,
  start_time time not null,
  duration_hours integer not null check (duration_hours between 1 and 3),
  status text not null default 'pending'
    check (status in ('pending','confirmed','rejected','cancelled')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','dp_paid','paid','refunded')),
  total_price integer not null default 0 check (total_price >= 0),
  dp_amount integer not null default 0 check (dp_amount >= 0),
  notes text,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_date_idx on public.bookings (booking_date);
create index if not exists bookings_status_idx on public.bookings (status);

alter table public.bookings enable row level security;

-- Admin dapat melihat dan mengelola semua booking setelah role admin disetel
-- pada Supabase Auth user app_metadata.
drop policy if exists "V35 admins manage bookings" on public.bookings;
create policy "V35 admins manage bookings"
on public.bookings for all
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- RPC publik: membuat booking secara atomik dan menolak jadwal bentrok.
-- Advisory lock per tanggal mencegah dua permintaan bersamaan lolos bersamaan.
create or replace function public.create_booking(
  p_customer_name text,
  p_customer_phone text,
  p_booking_date date,
  p_start_time time,
  p_duration_hours integer,
  p_total_price integer default 0,
  p_notes text default null
)
returns table (booking_id uuid, booking_status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_end_time time;
  v_id uuid;
begin
  if p_booking_date < current_date then
    raise exception 'Tanggal booking sudah lewat.';
  end if;
  if p_duration_hours not between 1 and 3 then
    raise exception 'Durasi booking harus 1 sampai 3 jam.';
  end if;
  if p_start_time < time '07:00' or p_start_time >= time '22:00' then
    raise exception 'Jam mulai harus antara 07:00 dan 21:00.';
  end if;
  v_end_time := p_start_time + make_interval(hours => p_duration_hours);
  if v_end_time > time '23:00' then
    raise exception 'Jam selesai maksimal pukul 23:00.';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_booking_date::text));

  if exists (
    select 1
    from public.bookings b
    where b.booking_date = p_booking_date
      and b.status in ('pending','confirmed')
      and (b.status = 'confirmed' or b.expires_at > now())
      and b.start_time < v_end_time
      and (b.start_time + make_interval(hours => b.duration_hours)) > p_start_time
  ) then
    raise exception 'Jadwal tersebut sudah terisi. Silakan pilih jam lain.';
  end if;

  insert into public.bookings (
    customer_name, customer_phone, booking_date, start_time,
    duration_hours, total_price, notes
  ) values (
    trim(p_customer_name), trim(p_customer_phone), p_booking_date,
    p_start_time, p_duration_hours, greatest(coalesce(p_total_price,0),0), p_notes
  ) returning id into v_id;

  return query select v_id, 'pending'::text;
end;
$$;

revoke all on function public.create_booking(text,text,date,time,integer,integer,text) from public;
grant execute on function public.create_booking(text,text,date,time,integer,integer,text) to anon, authenticated;

-- Mengubah status pending yang kedaluwarsa menjadi cancelled.
create or replace function public.expire_pending_bookings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_count integer;
begin
  update public.bookings
  set status = 'cancelled', updated_at = now()
  where status = 'pending' and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
