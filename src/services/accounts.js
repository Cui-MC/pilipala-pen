import {getJson,setJson,saveSession} from './storage.js';
const KEY='bili_accounts_v1';
let writes=Promise.resolve();
function serial(fn){const task=writes.then(fn,fn);writes=task.catch(()=>{});return task;}
export async function loadAccounts(){const v=await getJson(KEY,[]);return Array.isArray(v)?v.filter(x=>x&&x.login&&x.login.SESSDATA):[];}
export function rememberAccount(session){return serial(async()=>{
  if(!session||!session.login||!session.login.SESSDATA)return loadAccounts();
  const id=String(session.login.mid||session.login.DedeUserID||'');
  if(!id)return loadAccounts();
  const list=await loadAccounts();const next=[Object.assign({},session,{id})].concat(list.filter(x=>x.id!==id));
  await setJson(KEY,next);return next;
});}
export async function activateAccount(account){if(!account||!account.login)throw new Error('无效账号');await saveSession(account);}
export function forgetAccount(id){return serial(async()=>{const next=(await loadAccounts()).filter(x=>x.id!==id);await setJson(KEY,next);return next;});}
export function confirmationGate(pending,action,now=Date.now()){
  return pending&&pending.action===action&&now<pending.until?{confirmed:true,pending:null}:{confirmed:false,pending:{action,until:now+10000}};
}
