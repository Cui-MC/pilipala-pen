import {API} from './bili/piliplus_api.js';
import {getJson,setJson} from './storage.js';
import {normalizeVideo} from './feed.js';

const array=x=>Array.isArray(x)?x:[];
async function request(client,path,q){try{return await client.request(path,q);}catch(e){return {ok:false,stage:'transport',message:'网络请求失败，请重试'};}}
const validBV=x=>/^BV[0-9A-Za-z]{10}$/.test(x||'');
const ownerKey=x=>String(x||'guest').replace(/[^0-9A-Za-z:_-]/g,'');
export async function recentSearches(owner){const a=await getJson('bili_search_recent_'+ownerKey(owner),[]);return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,12):[];}
export async function rememberSearch(owner,word){const text=String(word||'').trim().slice(0,30);if(!text)return recentSearches(owner);const a=[text].concat((await recentSearches(owner)).filter(x=>x!==text)).slice(0,12);await setJson('bili_search_recent_'+ownerKey(owner),a);return a;}
export async function clearSearches(owner){await setJson('bili_search_recent_'+ownerKey(owner),[]);}
export async function favoriteFolders(client,owner,offline){
 if(!/^\d+$/.test(String(owner||'')))return {ok:false,message:'请先登录账号'};
 const key='bili_fav_folders_'+owner;
 if(offline)return {ok:true,items:array(await getJson(key,[])),cached:true};
 const r=await request(client,API.favFolders,{up_mid:owner,type:2});if(!r.ok)return r;
 const items=array((r.data||{}).list).filter(x=>Number(x.id)>0).map(x=>({id:Number(x.id),title:String(x.title||'收藏夹'),count:Number(x.media_count)||0}));await setJson(key,items);return {ok:true,items};
}
export async function favoriteVideos(client,owner,folder,page,offline){
 if(!/^\d+$/.test(String(owner||''))||!Number.isSafeInteger(Number(folder))||Number(folder)<=0)return {ok:false,message:'收藏夹参数无效'};
 const key='bili_fav_items_'+owner+'_'+folder;
 if(offline)return {ok:true,items:array(await getJson(key,[])),noMore:true,cached:true};
 const pn=Math.max(1,Math.floor(Number(page)||1));const r=await request(client,API.favVideos,{media_id:Number(folder),pn,ps:20,order:'mtime',type:0,platform:'web'});if(!r.ok)return r;
 const items=array((r.data||{}).medias).filter(x=>Number(x.type)===2||!x.type).map(x=>normalizeVideo({bvid:x.bvid,title:x.title,pic:x.cover,duration:x.duration,owner:{name:x.upper&&x.upper.name},stat:x.cnt_info||{}},'favorite')).filter(Boolean);
 const old=pn===1?[]:await getJson(key,[]);const merged=array(old).concat(items).filter((x,i,a)=>a.findIndex(y=>y.bvid===x.bvid)===i).slice(0,60);await setJson(key,merged);
 return {ok:true,items,noMore:!(r.data&&r.data.has_more)||!items.length};
}
export async function relatedVideos(client,bvid,offline){
 if(!validBV(bvid))return {ok:false,message:'视频标识无效'};const key='bili_related_'+bvid;
 if(offline)return {ok:true,items:array(await getJson(key,[])),cached:true};
 const r=await request(client,API.related,{bvid});if(!r.ok)return r;const items=(Array.isArray(r.data)?r.data:[]).map(x=>normalizeVideo(x,'related')).filter(Boolean).filter(x=>x.bvid!==bvid).slice(0,20);await setJson(key,items);return {ok:true,items};
}
