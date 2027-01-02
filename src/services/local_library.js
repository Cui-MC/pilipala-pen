import {getJson,setJson,updateJson,readJson,KEYS} from './storage.js';
import {toggleWatchLater} from './library.js';
export function localItems(value){
  const list=Array.isArray(value)?value:value&&Array.isArray(value.items)?value.items:[];
  const seen={};return list.filter(x=>x&&/^BV[0-9A-Za-z]{10}$/.test(x.bvid||'')&&!seen[x.bvid]&&(seen[x.bvid]=true)).slice(0,500);
}
export async function loadLocalLibrary(){
  const h=localItems(await getJson(KEYS.history,[]));
  const a=localItems(await getJson('bili_watchlater',[])),b=localItems(await getJson('bili_library',[]));
  return {history:h,later:localItems(a.concat(b))};
}
export async function saveLocalHistory(item,progress=0){
  const record=Object.assign({},item,{durationSec:item.durationSec||Math.floor((item.durationMs||0)/1000),progress:Math.floor(progress/1000),positionMs:Math.max(0,Math.floor(Number(progress)||0)),at:Date.now()});
  await updateJson(KEYS.history,v=>({version:1,items:localItems([record].concat(localItems(v)))}));
}
// 本地稍后再看的唯一写入口。capped=true 时沿用“稍后看”按钮的校验与 10 条上限。
let laterWrites=Promise.resolve();
export function toggleLocalLater(item,capped){
  const run=async()=>{
    const a=await readJson('bili_watchlater'),b=await readJson('bili_library');
    const later=localItems(localItems(a.value).concat(localItems(b.value)));
    const failed={ok:false,items:later,message:'稍后再看保存失败，请重试'};
    if(!a.ok||!b.ok)return failed;
    let items,message;
    if(later.some(x=>x.bvid===item.bvid)){items=later.filter(x=>x.bvid!==item.bvid);message='已移出稍后再看';}
    else if(capped){
      const added=toggleWatchLater({version:1,items:later},item);
      if(!added.library.items.some(x=>x.bvid===item.bvid))return {ok:true,items:later,message:added.message};
      items=[added.library.items[0]].concat(later);message=added.message;
    }else{items=localItems([item].concat(later));message='已加入本地稍后再看';}
    // Keep the legacy library's other privacy/playback settings untouched.
    const legacy=await updateJson('bili_library',v=>Object.assign({},v,{version:1,items}));
    const saved=await setJson('bili_watchlater',items);
    return legacy.ok&&saved?{ok:true,items,message}:failed;
  };
  const result=laterWrites.then(run,run);laterWrites=result.catch(()=>{});return result;
}
