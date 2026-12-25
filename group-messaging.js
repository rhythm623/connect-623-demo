/* CONNECT 623 local group communication simulation. No identity verification, network, or delivery. */
(function(root,factory){
  const api=factory(typeof module==="object"&&module.exports?require("./triple-coverage.js"):root.Connect623Coverage);
  if(typeof module==="object"&&module.exports)module.exports=api;else root.Connect623Messaging=api;
})(typeof globalThis==="object"?globalThis:this,function(C){
  "use strict";
  const copy=v=>JSON.parse(JSON.stringify(v));
  const fail=error=>({error});
  const phases=["confirmed","exhausted","emergency","reopened","cancelled"];
  const at=()=>new Date().toISOString();
  const validDate=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
  const membersFor=(coverage,requester)=>[
    {id:"studio",role:"Studio",name:"Demo Studio"},
    ...(requester?[{id:"requester",role:"Requesting Teacher",name:"Fictional Requesting Teacher"}]:[]),
    ...coverage.lineup.map(t=>({id:"substitute:"+t.id,role:t.role,name:t.name}))
  ];
  function allowedFor(coverage,requester){
    return ["studio",...(requester?["requester"]:[]),...coverage.lineup.filter(t=>t.status==="accepted").map(t=>"substitute:"+t.id)];
  }
  function activeFor(coverage){return coverage.phase==="confirmed"?"substitute:"+coverage.lineup[coverage.active].id:null;}
  function validRoom(r,archived){
    if(!r||!Number.isInteger(r.id)||r.id<1||r.archived!==archived||!phases.includes(r.phase)||!Array.isArray(r.members)||r.members.length<2||r.members.length>5||!Array.isArray(r.allowed)||!Array.isArray(r.messages)||r.messages.length>120)return false;
    const ids=new Set(r.members.map(m=>m?.id));
    if(ids.size!==r.members.length||!r.members.every(m=>m&&typeof m.id==="string"&&typeof m.role==="string"&&typeof m.name==="string"))return false;
    if(r.members[0].id!=="studio"||r.members[0].role!=="Studio")return false;
    const requester=r.members[1]?.id==="requester";
    if(requester&&r.members[1].role!=="Requesting Teacher")return false;
    const subs=r.members.slice(requester?2:1),roles=["Primary Substitute","First Backup","Second Backup"];
    if(subs.length<1||subs.length>3||!subs.every((m,i)=>m.id.startsWith("substitute:")&&m.id.length>"substitute:".length&&m.role===roles[i]))return false;
    if(r.allowed.some(id=>!ids.has(id))||new Set(r.allowed).size!==r.allowed.length)return false;
    if(archived&&(r.allowed.length!==0||!["reopened","cancelled"].includes(r.phase)||r.active!==null))return false;
    if(!archived&&(!r.allowed.includes("studio")||r.phase==="reopened"||r.phase==="cancelled"||(r.phase==="confirmed"?!(typeof r.active==="string"&&r.active.startsWith("substitute:")&&r.allowed.includes(r.active)):r.active!==null)))return false;
    if(!archived&&ids.has("requester")!==r.allowed.includes("requester"))return false;
    if(!archived&&r.phase!=="confirmed"&&r.allowed.some(id=>id.startsWith("substitute:")))return false;
    return r.messages.every((m,i)=>m&&m.sequence===i+1&&typeof m.text==="string"&&m.text.trim()&&m.text.length<=500&&validDate(m.at)&&((m.kind==="system"&&m.sender==="system")||(m.kind==="member"&&ids.has(m.sender))));
  }
  function valid(s){
    if(!s||s.version!==1||!Number.isInteger(s.nextId)||s.nextId<1||!Array.isArray(s.archives)||!(s.current===null||validRoom(s.current,false))||!s.archives.every(r=>validRoom(r,true)))return false;
    const ids=[...s.archives.map(r=>r.id),...(s.current?[s.current.id]:[])];
    return ids.length===s.nextId-1&&ids.every((id,i)=>id===i+1);
  }
  function system(room,text){room.messages.push({sequence:room.messages.length+1,kind:"system",sender:"system",text,at:at()});}
  function sync(previous,coverage,requester=false){
    if(previous!==null&&previous!==undefined&&!valid(previous))return fail("Saved group simulation is invalid; no changes made.");
    if(!C.valid(coverage)||typeof requester!=="boolean")return fail("Invalid coverage or request origin.");
    const s=previous?copy(previous):{version:1,nextId:1,current:null,archives:[]};
    if(coverage.phase==="pending"){
      if(s.current)return fail("Active group must be closed before selecting another lineup.");
      return {state:s};
    }
    if(["reopened","cancelled"].includes(coverage.phase)){
      if(s.current){
        s.current.phase=coverage.phase;s.current.active=null;s.current.allowed=[];s.current.archived=true;
        system(s.current,coverage.phase==="reopened"?"Emergency repost simulated. Group archived; replacement lineup receives a new conversation.":"Studio cancelled the demo class. Group archived.");
        s.archives.push(s.current);s.current=null;
      }
      return valid(s)?{state:s}:fail("Group archive invalid.");
    }
    const roster=membersFor(coverage,requester),allowed=allowedFor(coverage,requester),active=activeFor(coverage);
    if(!s.current){
      // Old saved confirmed simulations can initialize a group, but no historical messages are fabricated.
      const room={id:s.nextId++,archived:false,phase:coverage.phase,members:roster,allowed,active,messages:[]};
      system(room,"Demo coverage group created. No actual notifications were sent.");
      if(active)system(room,"Active substitute: "+roster.find(m=>m.id===active).role+".");
      if(coverage.phase!=="confirmed")system(room,"Coverage is unavailable; studio coordination is required.");
      s.current=room;
    }else{
      const r=s.current;
      if(JSON.stringify(r.members)!==JSON.stringify(roster))return fail("Group roster does not match confirmed coverage. No changes made.");
      const removed=r.allowed.filter(id=>!allowed.includes(id));
      for(const id of removed)system(r,r.members.find(m=>m.id===id).role+" left active coverage; simulated group posting access removed.");
      if(r.active!==active&&active)system(r,"Simulated backup handoff: "+roster.find(m=>m.id===active).role+" is now active.");
      if(r.phase!==coverage.phase){
        if(coverage.phase==="exhausted")system(r,"All confirmed coverage is exhausted. Emergency decision is required.");
        if(coverage.phase==="emergency")system(r,"Emergency recovery triggered in the simulation. Studio decision is pending.");
      }
      r.allowed=allowed;r.active=active;r.phase=coverage.phase;
    }
    return valid(s)?{state:s}:fail("Invalid group update.");
  }
  function view(state,sender,roomId){
    if(!valid(state))return fail("Group data is invalid.");
    const r=state.current;
    if(!r||r.id!==roomId||!r.allowed.includes(sender))return fail("Not a current simulated group member.");
    return {room:copy(r)};
  }
  function post(state,{sender,roomId,expectedCount,text}={}){
    const access=view(state,sender,roomId);
    if(access.error)return access;
    if(expectedCount!==access.room.messages.length)return fail("Conversation changed. Refresh before posting.");
    if(typeof text!=="string"||!text.trim()||text.trim().length>500)return fail("Enter a demo message between 1 and 500 characters.");
    if(access.room.messages.filter(m=>m.kind==="member").length>=100)return fail("Demo conversation message limit reached.");
    const s=copy(state),r=s.current;
    r.messages.push({sequence:r.messages.length+1,kind:"member",sender,text:text.trim(),at:at()});
    return valid(s)?{state:s}:fail("Invalid message; no change made.");
  }
  function archivesFor(state,sender){
    if(!valid(state)||sender!=="studio")return fail("Archived groups are visible only in the studio simulation.");
    return {rooms:copy(state.archives)};
  }
  return {valid,sync,view,post,archivesFor};
});
