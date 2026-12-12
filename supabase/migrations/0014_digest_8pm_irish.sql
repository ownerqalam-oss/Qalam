-- Send the daily digest at 8pm Irish time all year. pg_cron only knows UTC,
-- and Irish time is UTC+0 in winter and UTC+1 in summer, so the job fires at
-- both 19:00 and 20:00 UTC and the route only sends when it's 8pm in Dublin.
select cron.unschedule('daily-digest');

select cron.schedule(
  'daily-digest',
  '0 19,20 * * *',
  $$
  select net.http_post(
    url := 'https://qalam.ie/api/send-digest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'submission_webhook_secret' limit 1)
    ),
    body := '{}'::jsonb
  );
  $$
);
