import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createDecipheriv} from 'node:crypto';
import {NextResponse} from 'next/server';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export async function GET(){
  try{
    const key=Buffer.from(process.env.CORPORATE_SEAL_KEY||'','base64');
    if(key.length!==32)throw Error('Seal key unavailable');
    const encrypted=readFileSync(join(process.cwd(),'private','corporate-seal.enc'));
    const iv=encrypted.subarray(0,12);
    const tag=encrypted.subarray(encrypted.length-16);
    const ciphertext=encrypted.subarray(12,encrypted.length-16);
    const decipher=createDecipheriv('aes-256-gcm',key,iv);
    decipher.setAuthTag(tag);
    const image=Buffer.concat([decipher.update(ciphertext),decipher.final()]);
    return new NextResponse(new Uint8Array(image),{headers:{'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch(error){console.error('corporate seal unavailable',error);return NextResponse.json({error:'인감을 불러오지 못했습니다.'},{status:503,headers:{'Cache-Control':'private, no-store'}})}
}
