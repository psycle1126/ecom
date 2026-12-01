import postgres from 'postgres';

let connection: ReturnType<typeof postgres> | undefined;

export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 설정되지 않았습니다.');
  if (!connection) connection = postgres(process.env.DATABASE_URL, {
    max: 1, max_pipeline: 1, idle_timeout: 5, connect_timeout: 8,
    prepare: false,
  });
  return connection;
}
