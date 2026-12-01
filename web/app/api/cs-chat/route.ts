import {NextResponse} from 'next/server';

export const dynamic='force-dynamic';

const disconnected=()=>NextResponse.json(
  {error:'기존 잡스프로몰 상담원 대화함과의 연결이 해제됐습니다. 이 플랫폼 전용 CS 채널은 연결 전입니다.'},
  {status:410,headers:{'Cache-Control':'private, no-store'}}
);

export async function GET(){return disconnected()}
export async function POST(){return disconnected()}
export async function DELETE(){return disconnected()}
