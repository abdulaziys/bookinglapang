-- V35 ARENA: allow a customer to recover an unpaid booking after page reload.
-- Lookup requires both booking code and the exact WhatsApp number used at booking.
-- Only returns the minimum fields needed to resume payment; never returns phone or proof paths.
begin;
drop function if exists public.get_customer_booking(text,text);
create function public.get_customer_booking(p_booking_code text, p_customer_phone text)
returns table(
 booking_id uuid,
 booking_code text,
 customer_name text,
 booking_date date,
 start_time time,
 duration_hours integer,
 price_per_hour integer,
 total_price integer,
 dp_required integer,
 booking_status text,
 payment_status text,
 expires_at timestamptz,
 created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
 select
  b.id,
  b.booking_code,
  b.customer_name,
  b.booking_date,
  b.start_time,
  b.duration_hours,
  b.price_per_hour,
  b.total_price,
  b.dp_required,
  b.status,
  b.payment_status,
  b.expires_at,
  b.created_at
 from public.bookings b
 where upper(trim(b.booking_code)) = upper(trim(coalesce(p_booking_code,'')))
  and b.customer_phone = regexp_replace(coalesce(p_customer_phone,''),'[^0-9]','','g')
  and char_length(regexp_replace(coalesce(p_customer_phone,''),'[^0-9]','','g')) between 9 and 15
 limit 1;
$$;
revoke all on function public.get_customer_booking(text,text) from public;
grant execute on function public.get_customer_booking(text,text) to anon, authenticated;
commit;
