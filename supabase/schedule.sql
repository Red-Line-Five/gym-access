-- Run the scheduled job every minute from Supabase itself (Vercel's free plan only runs it once a day).
-- Every minute is what makes the payment receipt reach the member within about a minute.
--
-- 1. Database > Extensions: turn on pg_cron and pg_net.
-- 2. Replace YOUR-APP and YOUR-CRON-SECRET below (the same CRON_SECRET as in the web app's settings), then run this.
--    The secret is stored in Vault, not in the job's text.

select vault.create_secret('YOUR-CRON-SECRET', 'gym_cron_secret');

select cron.schedule(
  'gym-access-tick',
  '* * * * *',
  $$
  select net.http_get(
    url := 'https://YOUR-APP.vercel.app/api/cron/tick',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'gym_cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);

-- To check:  select * from cron.job_run_details order by start_time desc limit 5;
-- To stop:   select cron.unschedule('gym-access-tick');
