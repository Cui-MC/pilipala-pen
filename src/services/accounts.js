import {getJson,updateJson,saveSession} from './storage.js';
const KEY='bili_accounts_v1';
const accountList=v=>Array.isArray(v)?v.filter(x=>x&&x.login&&x.login.SESSDATA):[];
export async function loadAccounts(){return accountList(await getJson(KEY,[]));}
export async function rememberAccount(session){
  if(!session||!session.login||!session.login.SESSDATA)return loadAccounts();
  const id=String(session.login.mid||session.login.DedeUserID||'');
  if(!id)return loadAccounts();
  const entry=Object.assign({},session,{id});
  const r=await updateJson(KEY,v=>[entry].concat(accountList(v).filter(x=>x.id!==id)));
  return r.ok?r.value:[entry];
}
export async function activateAccount(account){if(!account||!account.login)throw new Error('无效账号');await saveSession(account);}
export async function forgetAccount(id){const r=await updateJson(KEY,v=>accountList(v).filter(x=>x.id!==id));return r.ok?r.value:[];}
export function confirmationGate(pending,action,now=Date.now()){
  return pending&&pending.action===action&&now<pending.until?{confirmed:true,pending:null}:{confirmed:false,pending:{action,until:now+10000}};
}
