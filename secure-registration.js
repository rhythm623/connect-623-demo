(function(){
"use strict";
const $=id=>document.getElementById(id);
const c=window.CONNECT623_REGISTRATION_CONFIG;
const ready=!!(c?.enabled && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(c.projectUrl) && c.publishableKey?.startsWith("sb_publishable_"));
let session=null,pending=null,busy=false;
$("availability").textContent=ready?"Email verification is available for authorized testers.":"Registration is not connected yet. No information will be sent or stored.";
$("send").disabled=!ready;
const val=id=>$(id).value.trim();
const hide=(id,v)=>{$(id).hidden=v};
const validRole=role=>role==="teacher"||role==="studio";
const validStatus=row=>!!row&&validRole(row.role)&&["registered","verified","background_checked"].includes(row.verification_status);
const validId=id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const generic="Unable to complete this step. Check the information, wait if rate-limited, and try again.";
function clear(){session=null;pending=null;$("emailForm").reset();$("codeForm").reset();$("profileForm").reset();setRole();hide("result",true);hide("profilePanel",true);hide("logout",true);hide("authPanel",false);hide("codeForm",true);hide("emailForm",false);$("authStatus").textContent="";$("profileStatus").textContent="";}
function setRole(){const teacher=val("role")==="teacher";hide("teacherFields",!teacher);$("teacherFields").disabled=!teacher;hide("studioFields",teacher);$("studioFields").disabled=teacher;}
$("role").onchange=setRole;setRole();
async function req(path,method="GET",body,token){
  if(!ready) throw Error("disabled");
  const headers={apikey:c.publishableKey,"Content-Type":"application/json"};
  if(token)headers.Authorization="Bearer "+token;
  if(method==="POST"&&path.startsWith("/rest/"))headers.Prefer="return=representation";
  const response=await fetch(c.projectUrl+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
  if(!response.ok)throw Error("request");
  return response.status===204?null:await response.json();
}
async function run(button,status,task){if(!ready||busy)return;busy=true;button.disabled=true;$(status).textContent="Working…";try{await task();}catch(_){$(status).textContent=generic;}finally{busy=false;button.disabled=false;}}
$("emailForm").onsubmit=e=>{e.preventDefault();return run($("send"),"authStatus",async()=>{const email=val("email").toLowerCase();if(email.length>254||!/^[^\s@]+@[^\s@]+$/.test(email))throw Error("email");await req("/auth/v1/otp","POST",{email,create_user:true});pending=email;hide("emailForm",true);hide("codeForm",false);$("authStatus").textContent="Check your email for the verification code.";});};
$("change").onclick=()=>{if(busy)return;clear();};
function status(row){if(!validStatus(row))throw Error("invalid status");$("badge").textContent=({registered:"Registered — email verified; credentials await review",verified:"Verified — professional credentials reviewed",background_checked:"Background Checked — screening reviewed"})[row.verification_status];hide("profilePanel",true);hide("result",false);}
$("codeForm").onsubmit=e=>{e.preventDefault();return run($("verify"),"authStatus",async()=>{
 if(!pending||!/^\d{6}$/.test(val("code")))throw Error("invalid verification");const s=await req("/auth/v1/verify","POST",{email:pending,token:val("code"),type:"email"});
 if(typeof s?.access_token!=="string"||!s.access_token)throw Error("missing token");
 const user=await req("/auth/v1/user","GET",undefined,s.access_token);
 if(!validId(user?.id)||!user.email_confirmed_at||user.is_anonymous!==false||user.email?.toLowerCase()!==pending)throw Error("identity unconfirmed");
 const existing=await req("/rest/v1/connect623_registration?select=role,verification_status&user_id=eq."+encodeURIComponent(user.id),"GET",undefined,s.access_token);
 if(!Array.isArray(existing)||existing.length>1||(existing.length===1&&!validStatus(existing[0])))throw Error("invalid registration response");
 session={token:s.access_token,id:user.id};$("codeForm").reset();hide("authPanel",true);hide("logout",false);
 if(existing.length)status(existing[0]);else {hide("profilePanel",false);$("profileStatus").textContent="Email verified. Complete your profile.";}
});};
$("profileForm").onsubmit=e=>{e.preventDefault();return run($("save"),"profileStatus",async()=>{
 if(!session)throw Error("login required");
 const role=val("role");if(!validRole(role))throw Error("invalid role");const keys=role==="teacher"?["weeklyAvailability","headshot","biography","resume","videos","references","funFacts","partyTricks"]:["studioName","address","website","staff"];
 const details=Object.fromEntries(keys.map(k=>[k,val(k)]));
 if(role==="teacher"){
   for(const [k,max] of [["experience",80],["rate",100000],["radius",10000]]){
     const raw=val(k),n=Number(raw);
     if(!raw||!Number.isFinite(n)||n<0||n>max)throw Error("invalid number");
     details[k]=n;
   }
   if(!details.weeklyAvailability)throw Error("missing availability");
 }else if(!details.studioName||!details.address||!details.staff)throw Error("missing studio details");
 const row={user_id:session.id,role,legal_name:val("name"),phone:val("phone"),city:val("city"),state:val("state"),zip:val("zip"),genres:val("genres"),details};
 if(row.legal_name.length<2||row.phone.length<7||!row.city||!row.state||row.zip.length<3||!row.genres)throw Error("missing profile details");
 const rows=await req("/rest/v1/connect623_registration","POST",row,session.token);
 if(!Array.isArray(rows)||rows.length!==1||!validStatus(rows[0])||rows[0].role!==role||rows[0].verification_status!=="registered")throw Error("invalid receipt");
 $("profileForm").reset();status(rows[0]);
});};
$("logout").onclick=()=>{if(busy)return;const token=session?.token;clear();if(token)req("/auth/v1/logout?scope=local","POST",{},token).catch(()=>{});};
})();