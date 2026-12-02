-- Permissions required by the submit-payment-proof Edge Function.
-- The function uses the server-side service_role secret only.
-- Do not grant SELECT on public.bookings to anon.

GRANT SELECT (id, customer_phone, status, payment_status, expires_at)
ON TABLE public.bookings TO service_role;

GRANT UPDATE (
  payment_status,
  payment_proof_path,
  payment_submitted_at,
  payment_rejection_note,
  expires_at
)
ON TABLE public.bookings TO service_role;
