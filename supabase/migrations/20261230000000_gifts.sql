-- Belly gifts: someone buys The First 30 and/or a year of Belly for a mama.
-- Written only by the server (service role): the Stripe webhook, /api/gift*,
-- and the daily gift cron. Not auto-applied: run in the Supabase SQL editor
-- (or `supabase db push`) before the gift pages go live.

CREATE TABLE IF NOT EXISTS public.belly_gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Secret in the recipient's link (/gift/open?g=...). 43 url-safe chars.
  token text NOT NULL UNIQUE CHECK (length(token) >= 32),
  stripe_session_id text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('first30', 'year', 'both')),
  amount_cents integer NOT NULL,
  from_name text NOT NULL,
  from_email text NOT NULL CHECK (from_email = lower(from_email)),
  to_name text NOT NULL,
  to_email text NOT NULL CHECK (to_email = lower(to_email)),
  note text NOT NULL DEFAULT '',
  -- Calendar day in America/Los_Angeles. The cron sends due gifts each morning.
  deliver_on date NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'sent', 'opened', 'claimed')),
  receipt_sent_at timestamptz,
  sent_at timestamptz,
  opened_at timestamptz,
  claimed_at timestamptz,
  claimed_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- Year gifts: when the gifted membership ends (null until claimed).
  premium_until timestamptz,
  -- Set when the mama already had a paid membership: her Stripe balance was credited instead.
  credited_customer text,
  renew_reminder_sent_at timestamptz,
  expired_at timestamptz,
  livemode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS belly_gifts_due_idx ON public.belly_gifts (deliver_on) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS belly_gifts_premium_idx ON public.belly_gifts (premium_until) WHERE premium_until IS NOT NULL AND expired_at IS NULL;
CREATE INDEX IF NOT EXISTS belly_gifts_to_email_idx ON public.belly_gifts (to_email);

ALTER TABLE public.belly_gifts ENABLE ROW LEVEL SECURITY;
-- No policies for anon/authenticated: only the service role reads or writes.
DROP POLICY IF EXISTS "Admins read gifts" ON public.belly_gifts;
CREATE POLICY "Admins read gifts" ON public.belly_gifts FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
