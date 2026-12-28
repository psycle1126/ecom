import {NextRequest, NextResponse} from 'next/server';
import {getPlatformUser, sessionCookie} from './lib/platform-auth';

const open = new Set(['/login', '/api/platform-auth/login', '/api/platform-auth/logout']);
const bronzeRead = new Set(['/api/ops-summary', '/api/sales', '/api/products', '/api/product-images', '/api/channel-products', '/api/order-workflow', '/api/headlines', '/api/market-research']);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, '') || '/';
  const safe = request.method === 'GET' || request.method === 'HEAD';
  const host = request.headers.get('host');
  const protocol = process.env.VERCEL === '1' ? 'https:' : request.nextUrl.protocol;
  const origin = host ? protocol + '//' + host : request.nextUrl.origin;
  if (!safe && request.headers.get('origin') !== origin) {
    return NextResponse.json({error: '허용되지 않은 요청입니다.'}, {status: 403});
  }
  if (open.has(path)) return NextResponse.next();
  try {
    const user = await getPlatformUser(request.cookies.get(sessionCookie)?.value);
    if (!user) {
      if (!path.startsWith('/api/')) return NextResponse.redirect(new URL('/login', request.url));
      return NextResponse.json({error: '로그인이 필요합니다.'}, {status: 401});
    }
    if (user.role === 'BRONZE' && path.startsWith('/api/') && path !== '/api/platform-auth/password' && (!safe || !bronzeRead.has(path))) {
      return NextResponse.json({error: '접근 권한이 없습니다.'}, {status: 403});
    }
    const response = NextResponse.next();
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch {
    return NextResponse.json({error: '로그인 상태를 확인할 수 없습니다.'}, {status: 503});
  }
}

export const config = {
  matcher: ['/', '/api/:path*'],
};

