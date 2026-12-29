import {NextResponse} from 'next/server';
import {db} from '../../../lib/db';
export const dynamic='force-dynamic';
export async function GET(){
  try{
    const sql=db();
    const rows=await sql`SELECT id,checked_at,role,status,message,needs,five_hour_remaining,weekly_remaining FROM agent_activity WHERE status<>'상담원 확인 필요' AND role NOT IN ('레이첼(CS)','샤론(CS)','써니','써니(영업)','써니(개인 비서)') ORDER BY checked_at DESC,id DESC LIMIT 60`;
    const usage=rows.find(row=>row.role==='codex_usage');
    return NextResponse.json({rows,usage},{headers:{'Cache-Control':'private, no-store'}});
  }catch(error){console.error('agent activity query failed',error);return NextResponse.json({error:'AI 작업 기록을 읽지 못했습니다.'},{status:500})}
}
