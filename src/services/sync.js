import {getJson,updateJson} from './storage.js';
import {localItems} from './local_library.js';
export async function syncLocalToCloud(client,cloud,login,local,isCurrent=()=>true){
  const id=String(login&& (login.mid||login.DedeUserID)||'');
  if(!id||!login.SESSDATA)return {ok:false,message:'请先登录'};
  const key='bili_sync_v1_'+id,done=await getJson(key,{history:[],later:[]});
  const result={ok:true,history:0,later:0,skipped:0,failed:0,cancelled:false};
  for(const kind of ['later','history']){
    for(const item of localItems(local[kind])){
      if(!isCurrent()){result.ok=false;result.cancelled=true;return result;}
      if((done[kind]||[]).includes(item.bvid)){result.skipped++;continue;}
      let r;
      if(kind==='later')r=await cloud.add(item);
      else{
        let cid=Number(item.cid)||0;
        if(!cid){const v=await client.fetchView(item.bvid);if(!isCurrent()){result.ok=false;result.cancelled=true;return result;}if(v.ok)cid=v.cid;}
        r=cid?await cloud.heartbeat(Object.assign({},item,{cid}),Math.max(0,Number(item.progress)||Math.floor((Number(item.positionMs)||0)/1000))*1000):{ok:false};
      }
      if(!isCurrent()){result.ok=false;result.cancelled=true;return result;}
      if(r&&r.ok){result[kind]++;done[kind]=Array.from(new Set((done[kind]||[]).concat(item.bvid)));await updateJson(key,v=>Object.assign({},v,{[kind]:Array.from(new Set(((v&&v[kind])||[]).concat(item.bvid)))}));}
      else{result.failed++;result.ok=false;}
    }
  }
  return result;
}
