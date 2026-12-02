-- Launch promo (Kyle 2026-11-27), applied to the MX project the same day. Runs through Nov 30, 2026 Eastern, then
-- switches itself off (the sweep unschedules its own job; the post trigger stops granting).
--  1. Every 6 hours (pg_cron job bakmx-welcome-sweep) each rider who signed up in the last 3 days, has no Pro and has
--     not heard from the official BAK MX account gets one welcome message from it.
--  2. A rider's first Community post turns on complimentary Pro and sends a thank-you from the same account.
-- bakmx.com team accounts are skipped. The trigger swallows its own errors so it can never stop a post saving.
-- Functions: bakmx_promo_open(), bakmx_official_message(uuid,text), bakmx_welcome_sweep(), bakmx_pro_on_first_post().
-- The exact SQL is in the Supabase migration history under launch_promo_welcome_and_pro_on_post.

-- 2026-11-30 (Kyle): extended 5 days. Runs through Dec 5, 2026 Eastern, then switches itself off the same way.
-- Migration history: launch_promo_extend_to_dec_5 (bakmx_promo_open cutoff and the welcome message date).

-- 2026-12-02 (Kyle): ended early, ahead of the first paid marketing push. bakmx_promo_open() now cuts off at
-- Dec 2, 2026 15:50 Eastern. Riders who already earned Pro keep it. Migration history: launch_promo_end_dec_2.
