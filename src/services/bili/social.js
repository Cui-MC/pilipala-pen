import {API} from './piliplus_api.js';
// PiliPlus ugcTriple contract (vendored reference, cab0114).
export async function tripleVideo(client,aid,csrf,bvid){
 if(!Number.isSafeInteger(Number(aid))||Number(aid)<=0||!csrf)return {ok:false,message:'缺少视频或登录信息'};
 const r=await client.postForm(API.base+API.triple,{aid:Number(aid),eab_x:2,ramval:0,source:'web_normal',ga:1,csrf,spmid:'333.788.0.0',statistics:JSON.stringify({appId:100,platform:5})},{headers:{Origin:'https://www.bilibili.com',Referer:'https://www.bilibili.com/video/'+bvid}});
 if(!r||!r.ok)return r||{ok:false,message:'三联请求失败'};
 const d=r.data||{};return {ok:true,like:!!d.like,coin:!!d.coin,fav:!!d.fav};
}
// 查询服务端点赞状态，不能依赖仅存于当前进程的本地缓存。
export async function fetchLikeState(client, aid) {
 if(!Number.isSafeInteger(Number(aid))||Number(aid)<=0)return {ok:false,message:'缺少视频信息'};
 const r=await client.request('/x/web-interface/archive/has/like',{aid:Number(aid)});
 if(!r||!r.ok)return r||{ok:false,message:'无法获取点赞状态'};
 if(r.data!==0 && r.data!==1)return {ok:false,message:'点赞状态响应无效'};
 return {ok:true,liked:r.data===1};
}
// 点赞（like=1 点赞 / like=2 取消）；与 triple 分离，供右栏独立按钮使用。
export async function likeVideo(client,aid,csrf,bvid,like){
 if(!Number.isSafeInteger(Number(aid))||Number(aid)<=0||!csrf)return {ok:false,message:'缺少视频或登录信息'};
 const r=await client.postForm(API.base+API.like,{aid:Number(aid),like:like?1:2,csrf,source:'web_normal',spmid:'333.788.0.0'},{headers:{Origin:'https://www.bilibili.com',Referer:'https://www.bilibili.com/video/'+bvid}});
 if(r&&r.ok)return {ok:true,liked:!!like};
 if(like&&r&&r.code===65006)return {ok:true,liked:true,already:true};
 return r||{ok:false,message:'点赞请求失败'};
}
// 投币（multiply=1 投 1 币；select_like 不叠加点赞，避免与独立点赞按钮冲突）。
export async function coinVideo(client,aid,csrf,bvid){
 if(!Number.isSafeInteger(Number(aid))||Number(aid)<=0||!csrf)return {ok:false,message:'缺少视频或登录信息'};
 const r=await client.postForm(API.base+API.coin,{aid:Number(aid),multiply:1,select_like:0,csrf,source:'web_normal',spmid:'333.788.0.0'},{headers:{Origin:'https://www.bilibili.com',Referer:'https://www.bilibili.com/video/'+bvid}});
 if(!r||!r.ok)return r||{ok:false,message:'投币请求失败'};
 return {ok:true,coin:1};
}
