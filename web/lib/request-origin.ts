import type {NextRequest} from 'next/server';

export function requestOrigin(request: NextRequest) {
  const host = request.headers.get('host');
  const protocol = process.env.VERCEL === '1' ? 'https:' : request.nextUrl.protocol;
  return host ? protocol + '//' + host : request.nextUrl.origin;
}