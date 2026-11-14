import {getJson,setJson,KEYS} from './storage.js';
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
  const lib=await loadLocalLibrary();const record=Object.assign({},item,{durationSec:item.durationSec||Math.floor((item.durationMs||0)/1000),progress:Math.floor(progress/1000),at:Date.now()});
  await setJson(KEYS.history,{version:1,items:localItems([record].concat(lib.history))});
}
export async function toggleLocalLater(item){
  const lib=await loadLocalLibrary(),exists=lib.later.some(x=>x.bvid===item.bvid);
  const items=exists?lib.later.filter(x=>x.bvid!==item.bvid):localItems([item].concat(lib.later));
  // Keep the legacy library's other privacy/playback settings untouched.
  const legacy=await getJson('bili_library',{});
  await setJson('bili_library',Object.assign({},legacy,{version:1,items}));
  await setJson('bili_watchlater',items);return items;
}
