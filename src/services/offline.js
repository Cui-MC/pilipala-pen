import {getJson,setJson,updateJson} from './storage.js';
// 与 play_session.js 互相引用：两边都只在函数体内使用对方的导出，循环导入无副作用。
import {resumePosition} from './play_session.js';
const KEY='bili_offline_v1';
const offlineList=x=>Array.isArray(x)?x.filter(it=>/^BV[0-9A-Za-z]{10}$/.test(it.bvid||'')&&String(it.localPath||'').startsWith('/userdisk/penbili-cache/')):[];
export async function loadOffline(){return offlineList(await getJson(KEY,[]));}
export async function saveOffline(item){await updateJson(KEY,v=>[item].concat(offlineList(v).filter(x=>x.bvid!==item.bvid)));}
export function offlineResult(item){
 if(!item||!/^\/userdisk\/penbili-cache\/BV[0-9A-Za-z]{10}\.mp4$/.test(item.localPath||''))return {ok:false,stage:'offline',message:'没有已下载的视频，请联网下载后再试'};
 return {ok:true,url:item.localPath,audioUrl:'',qn:16,cid:item.cid||1,aid:item.aid||0,durationMs:(item.durationSec||0)*1000,startMs:resumePosition(item.positionMs,(item.durationSec||0)*1000),title:item.title,description:item.description||'',up:item.up||'',width:item.width||640,height:item.height||360,fps:item.fps||30,host:'offline',bvid:item.bvid};
}

// Persist only public metadata. Never store signed CDN URLs or credentials.
const TASK_KEY='bili_download_tasks_v2';
export function downloadMeta(it){const r={};['bvid','title','description','up','cid','aid','width','height','fps','durationSec','status','attempts','bytes','downloadedMs','note'].forEach(k=>{if(it[k]!==undefined)r[k]=it[k];});return r;}
export async function loadDownloads(){const x=await getJson(TASK_KEY,[]);return Array.isArray(x)?x.filter(it=>/^BV[0-9A-Za-z]{10}$/.test(it.bvid||'')).map(downloadMeta):[];}
export async function saveDownloads(items){await setJson(TASK_KEY,items.map(downloadMeta));}
export async function removeOffline(bvid){await updateJson(KEY,v=>offlineList(v).filter(x=>x.bvid!==bvid));}
export function downloadLabel(it){const mb=(Number(it.bytes||0)/1048576).toFixed(1)+' MB';if(it.status==='done')return '已完成 · '+mb;if(it.status==='running'){const total=(it.durationSec||0)*1000;const pct=total>0?Math.min(99,Math.max(0,Math.floor((it.downloadedMs||0)*100/total)))+'% · ':'';return '下载中 '+pct+mb;}return (it.note||'下载已中断，可重试')+' · '+mb;}
