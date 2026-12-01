import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {NextRequest} from 'next/server';
import {db} from './db';

const cookieName='pharmcle_staff_session';
const lifetime=30*24*60*60;
const secret=()=>process.env.ZAPSPRO_STAFF_TOKEN||'';
const signature=(value:string)=>createHmac('sha256',secret()).update(value).digest('hex');
export async function validStaffToken(token:string){if(token.length<48||token.length>256)return false;const hash=createHash('sha256').update(token).digest('hex');const sql=db();const rows=await sql`SELECT token_hash FROM zaps_chat_staff_keys WHERE token_hash=${hash} LIMIT 1`;return rows.length===1&&timingSafeEqual(Buffer.from(hash),Buffer.from(String(rows[0].token_hash)))}
export function staffSessionCookie(){if(!secret())throw Error('상담원 세션 비밀키가 없습니다.');const value=`${Math.floor(Date.now()/1000)+lifetime}.${randomBytes(24).toString('hex')}`;return {name:cookieName,value:`${value}.${signature(value)}`,maxAge:lifetime,httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/'}}
export function hasStaffSession(request:NextRequest){if(!secret())return false;const raw=request.cookies.get(cookieName)?.value||'',match=/^(\d+)\.([0-9a-f]{48})\.([0-9a-f]{64})$/.exec(raw);if(!match||Number(match[1])<Math.floor(Date.now()/1000))return false;const expected=signature(`${match[1]}.${match[2]}`);return timingSafeEqual(Buffer.from(expected),Buffer.from(match[3]))}
export async function authorizedStaff(request:NextRequest){return hasStaffSession(request)||validStaffToken(request.headers.get('x-staff-token')||'')}
export function staffSsoAutoLoginEnabled(){return process.env.VERCEL_ENV==='production'&&process.env.CS_AUTO_AUTH_VERCEL_SSO==='1'&&!!secret()}
