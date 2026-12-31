-- Run once after the two Sunny secrets are installed in the project's Vault.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'pharmcle-sunny-news',
  '*/30 * * * *',
  $job$
    SELECT net.http_post(
      url := 'https://pharmcle-ecom-manager.vercel.app/api/sunny/cloud-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || decrypted_secret
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    )
    FROM vault.decrypted_secrets
    WHERE name = 'pharmcle_sunny_cron_token'
  $job$
);
