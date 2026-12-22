import Admin from './admin';
import {db} from '../lib/db';
import {unstable_cache} from 'next/cache';

export const dynamic='force-dynamic';

const getConnectedChannels=unstable_cache(async()=>{
  const rows=await db()`SELECT DISTINCT channel FROM channel_products WHERE source_kind ILIKE '%API%' AND last_synced_at ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T| )' AND last_synced_at::timestamptz > NOW()-INTERVAL '48 hours' AND channel<>'SABANGNET'`;
  return rows.map(row=>String(row.channel));
},['verified-channel-status'],{revalidate:300});

export default async function Home() {
  let connectedChannels:string[]=[];
  try{
    connectedChannels=await getConnectedChannels();
  }catch(error){
    console.error('channel verification read failed',error);
  }
  return <Admin connectedChannels={connectedChannels}/>;
}
