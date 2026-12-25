/* CONNECT 623 Golden Link nonmonetary demo recognition; no real attendance, reward or payout. */
(function(root,factory){
  const B=typeof module==="object"&&module.exports?require("./booking-lifecycle.js"):root.Connect623Booking;
  const C=typeof module==="object"&&module.exports?require("./triple-coverage.js"):root.Connect623Coverage;
  const api=factory(B,C);
  if(typeof module==="object"&&module.exports)module.exports=api;else root.Connect623GoldenLink=api;
})(typeof globalThis==="object"?globalThis:this,function(B,C){
  "use strict";
  const tiers=[
    {name:"Bronze Link",threshold:1,color:"#CD8D5E"},
    {name:"Silver Link",threshold:5,color:"#C4D0DC"},
    {name:"Gold Link",threshold:15,color:"#E4B94D"},
    {name:"Platinum Link",threshold:30,color:"#B2C5DA"},
    {name:"Diamond Link",threshold:60,color:"#72D9F5"}
  ];
  const studioKey=v=>typeof v==="string"?v.trim().toLowerCase():"";
  const validStudio=v=>typeof v==="string"&&v===studioKey(v)&&v.length<=254&&/^[^\s@]+@[^\s@]+$/.test(v);
  const validId=v=>typeof v==="string"&&/^demo-[0-9a-f]{32}$/.test(v);
  const teacherKey=t=>JSON.stringify([String(t.id),t.name.trim().toLowerCase()]);
  const fail=error=>({error});
  function identity(email,requests,random=globalThis.crypto){
    const studio=studioKey(email);
    if(!validStudio(studio)||!Array.isArray(requests)||!random?.getRandomValues)return fail("Unable to generate a demo request identity.");
    const seen=new Set(requests.map(r=>r?.demoRequestId));
    for(let i=0;i<5;i++){
      const bytes=new Uint8Array(16);try{random.getRandomValues(bytes);}catch(_){return fail("Unable to generate a demo request identity.");}
      const id="demo-"+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
      if(!seen.has(id))return {identity:{demoRequestId:id,demoStudioKey:studio}};
    }
    return fail("Could not generate a unique demo request identity.");
  }
  function completed(request,booking){
    if(!request||!C.valid(request.demoCoverage)||request.demoCoverage.version!==2||!B.valid(booking)||booking.current?.phase!=="completed"||booking.reviewLock)return false;
    const sync=B.sync(booking,request,request.demoCoverage);
    return !sync.error&&JSON.stringify(sync.state)===JSON.stringify(booking)&&booking.current.events.at(-1)?.actor==="studio"&&booking.current.events.at(-1)?.phase==="completed";
  }
  function award(request,newBooking){
    if(!request||!validId(request.demoRequestId)||!validStudio(request.demoStudioKey))return fail("Demo request identity missing.");
    if(request.demoGoldenLink!==undefined)return fail("This request already has a recognition record.");
    const prior=request.demoBooking;
    if(!B.valid(prior)||prior.current?.phase!=="submitted"||!completed(request,newBooking))return fail("A newly studio-verified demo completion is required.");
    const before=prior.current,after=newBooking.current;
    if(after.id!==before.id||JSON.stringify(after.assignee)!==JSON.stringify(before.assignee)||JSON.stringify(after.schedule)!==JSON.stringify(before.schedule)||after.note!==before.note||
       after.events.length!==before.events.length+1||JSON.stringify(after.events.slice(0,-1))!==JSON.stringify(before.events)||JSON.stringify(newBooking.archive)!==JSON.stringify(prior.archive))return fail("Completion receipt does not match the submitted booking.");
    return {award:{version:1,requestId:request.demoRequestId,bookingId:after.id,studioKey:request.demoStudioKey,teacherId:teacherKey(after.assignee),teacherName:after.assignee.name,links:1,earnedAt:after.events.at(-1).at}};
  }
  function verified(r){
    const a=r?.demoGoldenLink;if(!a||a.version!==1||a.links!==1||!validId(r.demoRequestId)||!validStudio(r.demoStudioKey)||!completed(r,r.demoBooking))return false;
    const b=r.demoBooking.current;
    return a.requestId===r.demoRequestId&&a.bookingId===b.id&&a.studioKey===r.demoStudioKey&&a.teacherId===teacherKey(b.assignee)&&a.teacherName===b.assignee.name&&a.earnedAt===b.events.at(-1).at;
  }
  function progress(count){
    count=Number.isSafeInteger(count)&&count>=0?count:0;
    const idx=tiers.findLastIndex(t=>count>=t.threshold),current=idx>=0?tiers[idx]:null,next=tiers[idx+1]||null;
    const floor=current?.threshold||0;
    return {count,current:current?.name||"No Link Yet",color:current?.color||"#9CAFC2",next:next?.name||null,nextThreshold:next?.threshold||null,remaining:next?next.threshold-count:0,percent:next?Math.round(100*(count-floor)/(next.threshold-floor)):100};
  }
  function summary(requests,email){
    const key=studioKey(email);
    if(!validStudio(key)||!Array.isArray(requests))return {studio:progress(0),teachers:[],withheld:0};
    const byId=new Map();
    let withheld=0;
    for(const r of requests){
      // Include all copies of award-bearing IDs in conflict detection, even across studio scopes.
      if(!r?.demoGoldenLink)continue;
      const id=r.demoRequestId;
      if(!validId(id)){if(r.demoStudioKey===key||r.demoGoldenLink.studioKey===key)withheld++;continue;}
      const group=byId.get(id)||[];group.push(r);byId.set(id,group);
    }
    let studio=0;const teachers=new Map();
    for(const records of byId.values()){
      if(!records.some(r=>r.demoStudioKey===key||r.demoGoldenLink.studioKey===key))continue;
      const first=records[0],a=first.demoGoldenLink;
      if(!records.every(r=>verified(r)&&JSON.stringify(r.demoGoldenLink)===JSON.stringify(a)&&JSON.stringify(r.demoBooking.current)===JSON.stringify(first.demoBooking.current))||a.studioKey!==key){withheld++;continue;}
      studio++;
      const previous=teachers.get(a.teacherId)||{id:a.teacherId,name:a.teacherName,count:0};
      previous.count++;teachers.set(a.teacherId,previous);
    }
    return {studio:progress(studio),teachers:[...teachers.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).map(t=>({...t,...progress(t.count)})),withheld};
  }
  return {tiers,studioKey,identity,award,verified,progress,summary};
});
