import { API } from './bili/piliplus_api.js';
import { normalizeCover } from './feed.js';
const authError = () => ({ok:false,stage:'auth',message:'请切回账号模式并登录'});
export function cloudItem(raw) {
  const h=raw.history||{}, o=raw.owner||{};
  const bvid=raw.bvid||h.bvid;
  if(!/^BV[0-9A-Za-z]{10}$/.test(bvid||''))return null;
  return {kind:'video',bvid,aid:Number(raw.aid||h.oid)||0,cid:Number(raw.cid||h.cid)||0,
    title:raw.title||'未命名',up:raw.author_name||o.name||'',cover:normalizeCover(raw.pic||raw.cover||''),
    durationSec:Number(raw.duration)||0,at:(Number(raw.view_at)||0)*1000,progress:Number(raw.progress)||0};
}
export function cloudAccount(client, login, mode) {
  const allowed=mode==='account' && login && login.SESSDATA;
  const post=(path,data)=>!allowed||!login.bili_jct?Promise.resolve(authError()):client.postForm(API.base+path,Object.assign({csrf:login.bili_jct},data));
  return {
    async history(cursor) {
      if(!allowed)return authError();
      const r=await client.request(API.history,Object.assign({type:'archive',ps:20,max:0,view_at:0},cursor||{}));
      return r.ok?{ok:true,items:(r.data.list||[]).map(cloudItem).filter(Boolean),cursor:r.data.cursor||{}}:r;
    },
    async later(page=1) {
      if(!allowed)return authError();
      const r=await client.signedRequest(API.later,{pn:page,ps:20,viewed:0,key:'',asc:false,need_split:true,web_location:333.881});
      return r.ok?{ok:true,items:(r.data.list||[]).map(cloudItem).filter(Boolean),count:Number(r.data.count)||0}:r;
    },
    add:item=>post(API.laterAdd,{bvid:item.bvid}),
    remove:item=>item.aid?post(API.laterDelete,{resources:item.aid}):Promise.resolve({ok:false,stage:'param',message:'缺少 aid，请刷新稍后再看'}),
    heartbeat:(session,progress)=>post(API.heartbeat,{bvid:session.bvid,cid:session.cid,type:3,played_time:Math.max(0,Math.floor(progress/1000))}),
    // 云端观看进度：取最近一页历史，按 bvid 匹配（progress 秒；-1 = 已看完；cid 为上次分P）
    async progress(bvid) {
      if(!allowed)return authError();
      const r=await client.request(API.history,{type:'archive',ps:20,max:0,view_at:0});
      if(!r.ok)return r;
      const list=Array.isArray(r.data&&r.data.list)?r.data.list:[];
      for(let i=0;i<list.length;i++){
        const it=cloudItem(list[i]);
        if(it&&it.bvid===bvid){return {ok:true,found:true,cid:it.cid,progress:it.progress,durationSec:it.durationSec,at:it.at};}
      }
      return {ok:true,found:false};
    },
    // 上报观看进度 POST /x/v2/history/report（progress 秒；-1 = 播完）
    report:(session,progressSec)=>{
      const aid=Number(session&&session.aid)||0, cid=Number(session&&session.cid)||0;
      if(!(aid>0)||!(cid>0))return Promise.resolve({ok:false,stage:'param',message:'缺少稿件或分P'});
      const raw=Number(progressSec);
      const progress=raw===-1?-1:(isFinite(raw)&&raw>0?Math.floor(raw):0);
      return post(API.historyReport,{aid,cid,progress,platform:'android'});
    }
  };
}
