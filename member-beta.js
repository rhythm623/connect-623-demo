(function(){
'use strict';
const $=id=>document.getElementById(id),v=id=>$(id).value.trim(),hide=(id,h)=>{$(id).hidden=h;};
const ready=window.CONNECT623_MEMBER_BETA?.enabled===true&&location.protocol==='https:';
const panels=['auth','invitation','agreement','member','operator','logout'];
let token=null,current=null,busy=false,address=null;
function clear(){token=null;current=null;address=null;for(const id of panels)hide(id,true);for(const el of document.querySelectorAll('form'))el.reset();$('terms').textContent='';$('inviteResult').textContent='';$('studioResult').textContent='';$('applicantList').textContent='';hide('verify',true);hide('send',false);if(ready)hide('auth',false);}
clear();
if(!ready){$('notice').textContent='Development preview only. Real registration and beta access are disabled.';return;}
$('notice').textContent='Authorized staging only. Access requires invitation and account approval.';
async function call(path,payload){
 const headers={'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
 const response=await fetch('/api/connect623'+path,{method:'POST',headers,body:JSON.stringify(payload),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error==='AUTH_REQUIRED'?'Sign in again.':'Unable to complete this action.');
 return data;
}
async function run(task){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('button')];for(const b of buttons)b.disabled=true;try{$('status').textContent='Working…';await task();$('status').textContent='Done.';}catch(e){$('status').textContent=e.message==='Sign in again.'?e.message:'Unable to complete this action.';}finally{busy=false;for(const b of buttons)b.disabled=false;}}
function bind(id,task){$(id).onsubmit=e=>{e.preventDefault();return run(task);};}
async function status(){
 const r=await call('/account',{type:'status'});current=r;
 for(const id of panels)hide(id,true);hide('logout',false);
 if(r.state==='operator'){hide('operator',false);return;}
 if(r.state==='invite_required'){hide('invitation',false);return;}
 if(r.state==='agreement_required'&&r.agreement){$('terms').textContent=r.agreement.text;hide('agreement',false);return;}
 if(r.state==='active')await call('/account',{type:'openSession'});
 $('memberState').textContent=({active:'Account approved. Live portal integration remains pending.',pending_review:'Waiting for account review.',suspended:'Account access suspended.',agreement_required:'Waiting for approved agreement.'})[r.state]||'Access pending.';
 hide('member',false);
}
bind('send',async()=>{address=v('email');await call('/auth/code',{email:address,captchaToken:v('captcha')});$('captcha').value='';hide('send',true);hide('verify',false);});
bind('verify',async()=>{const r=await call('/auth/verify',{email:address,code:v('code'),captchaToken:v('verifyCaptcha')});token=r.accessToken;$('verify').reset();await status();});
bind('redeem',async()=>{await call('/account',{type:'redeem',code:v('invite'),legalName:v('legalName')});$('redeem').reset();await status();});
bind('accept',async()=>{if(!current?.agreement)throw Error('Missing agreement');await call('/account',{type:'acceptTerms',version:current.agreement.version,digest:current.agreement.digest,signature:v('signature')});$('accept').reset();await status();});
$('refresh').onclick=()=>run(status);
$('inviteRole').onchange=()=>hide('studioFields',v('inviteRole')!=='studio');
bind('createStudio',async()=>{const r=await call('/account',{type:'createStudio',name:v('studioName')});$('studioResult').textContent='Studio ID: '+r.studioId;});
bind('issueInvite',async()=>{const role=v('inviteRole'),r=await call('/account',{type:'invite',email:v('inviteEmail'),role,studioId:role==='studio'?v('studioId'):null,membershipRole:role==='studio'?v('membershipRole'):null});$('inviteResult').textContent='Invitation ID: '+r.inviteId+' — code (share privately): '+r.inviteCode;});
bind('revokeInvite',async()=>{await call('/account',{type:'revokeInvite',inviteId:v('revokeId')});$('revokeInvite').reset();$('inviteResult').textContent='';});
$('listApplicants').onclick=()=>run(async()=>{const r=await call('/account',{type:'listApplicants'});$('applicantList').textContent=r.applicants.map(a=>a.legalName+' / '+a.role+' / '+a.userId+' / agreement '+(a.agreementAccepted?'accepted':'pending')).join('\n')||'No pending applicants.';});
bind('review',async()=>{await call('/account',{type:v('reviewAction'),userId:v('reviewId')});$('review').reset();});
$('logout').onclick=()=>run(async()=>{try{await call('/auth/logout',{});}finally{clear();}});
window.addEventListener('pagehide',clear);
})();
