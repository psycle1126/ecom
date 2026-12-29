BEGIN;

CREATE TABLE private.sunny_chat_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id bigint NOT NULL REFERENCES private.platform_users(id) ON DELETE CASCADE,
  messages jsonb NOT NULL,
  headlines jsonb NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed')),
  reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz
);
CREATE INDEX sunny_chat_status_idx ON private.sunny_chat_requests(status, created_at);
CREATE UNIQUE INDEX sunny_one_pending_chat ON private.sunny_chat_requests (user_id)
  WHERE status IN ('queued','running');

CREATE TABLE private.sunny_push_devices (
  endpoint text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES private.platform_users(id) ON DELETE CASCADE,
  subscription jsonb NOT NULL,
  seen_ids text[],
  checked_at timestamptz,
  test_requested boolean NOT NULL DEFAULT false
);
CREATE INDEX sunny_push_user_idx ON private.sunny_push_devices(user_id);
ALTER TABLE private.sunny_chat_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.sunny_push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.sunny_chat_requests, private.sunny_push_devices FROM PUBLIC, anon, authenticated;
COMMIT;
