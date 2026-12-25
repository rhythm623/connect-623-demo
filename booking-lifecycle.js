/* CONNECT 623 booking/check-in/completion development simulation; no real booking or payment. */
(function(root,factory){
  const api=factory(typeof module==="object"&&module.exports?require("./triple-coverage.js"):root.Connect623Coverage);
  if(typeof module==="object"&&module.exports)module.exports=api;else root.Connect623Booking=api;
})(typeof globalThis==="object"?globalThis:this,function(C){
  "use strict";
  const copy=x=>JSON.parse(JSON.stringify(x)),fail=error=>({error});
  const phases=["confirmed","checked_in","in_progress","submitted","completed","review_required","incomplete","superseded","interrupted"];
  const currentPhases=phases.slice(0,7);
  const when=()=>new Date().toISOString();
  const snapshot=r=>({date:r.date,start:r.start,end:r.end,genre:r.genre,level:r.level||"",city:r.studioCity||"",state:r.studioState||""});
  function validSchedule(s){
    if(!s||typeof s.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!["start","end","genre","level","city","state"].every(k=>typeof s[k]==="string")||!s.genre.trim())return false;
    const d=new Date(s.date+"T12:00:00Z"),time=/^([01]\d|2[0-3]):[0-5]\d$/;
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s.date&&time.test(s.start)&&time.test(s.end)&&s.start<s.end;
  }
  function assignee(c){
    if(c.version!==2||c.phase!=="confirmed")return null;
    const t=c.lineup[c.active];
    return {id:String(t.id),name:t.name,role:t.role,agreedCents:t.term.amountCents};
  }
  function validEvents(r){
    const transitions={confirmed:["checked_in","superseded"],checked_in:["in_progress","superseded"],in_progress:["submitted","review_required","interrupted"],submitted:["completed","review_required","interrupted"],review_required:["incomplete","interrupted"],incomplete:["interrupted"],completed:[],superseded:[],interrupted:[]};
    return r.events.every((e,i)=>{
      if(!e||e.sequence!==i+1||typeof e.label!=="string"||e.label.length>200||!phases.includes(e.phase)||typeof e.at!=="string"||!Number.isFinite(Date.parse(e.at)))return false;
      if(i===0)return e.actor==="system"&&["confirmed","review_required"].includes(e.phase);
      if(!transitions[r.events[i-1].phase]?.includes(e.phase))return false;
      if(["checked_in","in_progress","submitted"].includes(e.phase))return e.actor==="substitute:"+r.assignee.id;
      if(["completed","review_required","incomplete"].includes(e.phase))return e.actor==="studio";
      return e.actor==="system";
    })&&r.events.at(-1).phase===r.phase;
  }
  function validRecord(r,archived){
    return !!r&&Number.isInteger(r.id)&&r.id>0&&r.archived===archived&&(archived?["superseded","interrupted"].includes(r.phase):currentPhases.includes(r.phase))&&validSchedule(r.schedule)&&
      r.assignee&&typeof r.assignee.id==="string"&&r.assignee.id&&typeof r.assignee.name==="string"&&r.assignee.name&&["Primary Substitute","First Backup","Second Backup"].includes(r.assignee.role)&&Number.isInteger(r.assignee.agreedCents)&&r.assignee.agreedCents>=0&&r.assignee.agreedCents<=100000000&&
      typeof r.note==="string"&&r.note.length<=300&&Array.isArray(r.events)&&r.events.length>=1&&r.events.length<=20&&validEvents(r);
  }
  function valid(s){
    if(!s||s.version!==1||typeof s.reviewLock!=="boolean"||!Number.isInteger(s.nextId)||s.nextId<1||!Array.isArray(s.archive)||!s.archive.every(r=>validRecord(r,true))||!(s.current===null||validRecord(s.current,false)))return false;
    const ids=[...s.archive.map(r=>r.id),...(s.current?[s.current.id]:[])];
    if(ids.length!==s.nextId-1||!ids.every((id,i)=>id===i+1))return false;
    if(s.current&&s.reviewLock&&!["review_required","incomplete"].includes(s.current.phase))return false;
    return true;
  }
  function event(r,label,actor="system"){r.events.push({sequence:r.events.length+1,phase:r.phase,label,actor,at:when()});}
  function sync(previous,request,coverage){
    if(previous!=null&&!valid(previous))return fail("Saved demo booking is invalid; no changes made.");
    if(!C.valid(coverage)||!request||!validSchedule(snapshot(request)))return fail("Invalid class details or coverage.");
    const s=previous?copy(previous):{version:1,nextId:1,reviewLock:false,current:null,archive:[]};
    const active=assignee(coverage),schedule=snapshot(request);
    if(s.current&&JSON.stringify(s.current.schedule)!==JSON.stringify(schedule))return fail("Class details changed. Existing booking receipt is protected.");
    if(s.current&&active&&JSON.stringify(s.current.assignee)===JSON.stringify(active))return {state:s};
    if(s.current){
      const r=s.current;
      if(r.phase==="completed")return fail("A verified completed class cannot be reassigned.");
      const started=["in_progress","submitted","review_required","incomplete"].includes(r.phase);
      if(started)s.reviewLock=true;
      r.phase=started?"interrupted":"superseded";r.archived=true;
      event(r,started?"Coverage changed after class activity or review; manual resolution required.":"Coverage changed before class start; receipt superseded.");
      s.archive.push(r);s.current=null;
    }
    if(active){
      const r={id:s.nextId++,archived:false,phase:s.reviewLock?"review_required":"confirmed",schedule,assignee:active,note:"",events:[]};
      event(r,s.reviewLock?"Replacement receipt requires studio review; class cannot automatically restart.":"Simulated booking confirmed after studio approval.");
      s.current=r;
    }
    return valid(s)?{state:s}:fail("Booking update invalid.");
  }
  function transition(state,action,request,coverage){
    if(!valid(state)||!state.current||!action||!C.valid(coverage))return fail("No valid active demo booking.");
    const checked=sync(state,request,coverage);
    if(checked.error||JSON.stringify(checked.state)!==JSON.stringify(state))return fail("Booking is not synchronized with current coverage.");
    const r0=state.current;
    if(coverage.phase!=="confirmed"||action.bookingId!==r0.id||action.expectedCount!==r0.events.length)return fail("Booking changed. Refresh before continuing.");
    const s=copy(state),r=s.current,sub="substitute:"+r.assignee.id;
    const done=(phase,label)=>{r.phase=phase;event(r,label,action.actor);return valid(s)?{state:s}:fail("Invalid booking transition.");};
    if(action.type==="checkIn"&&action.actor===sub&&r.phase==="confirmed")return done("checked_in","Active substitute simulated check-in.");
    if(action.type==="start"&&action.actor===sub&&r.phase==="checked_in")return done("in_progress","Active substitute simulated class start.");
    if(action.type==="submit"&&action.actor===sub&&r.phase==="in_progress"){
      if(typeof action.note!=="string"||action.note.trim().length>300)return fail("Completion note must be at most 300 fictional characters.");
      r.note=action.note.trim();return done("submitted","Active substitute submitted simulated class completion for studio review.");
    }
    if(action.type==="verify"&&action.actor==="studio"&&r.phase==="submitted")return done("completed","Studio verified simulated class completion. No payment created; separate demo recognition may apply.");
    if(action.type==="flag"&&action.actor==="studio"&&["in_progress","submitted"].includes(r.phase)){s.reviewLock=true;return done("review_required","Studio flagged the demo class for manual review.");}
    if(action.type==="closeIncomplete"&&action.actor==="studio"&&r.phase==="review_required"){s.reviewLock=true;return done("incomplete","Studio closed the simulation as incomplete; no completion credit or payout.");}
    return fail("Action is not allowed for this simulated role or stage.");
  }
  return {valid,sync,transition};
});
