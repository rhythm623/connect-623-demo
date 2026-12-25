/* CONNECT 623 Triple Coverage development simulation. No network, auth, booking or notification. */
(function(root,factory){
  const api=factory(typeof module==="object"&&module.exports?require("./smart-matching.js"):root.Connect623Matching);
  if(typeof module==="object"&&module.exports)module.exports=api;else root.Connect623Coverage=api;
})(typeof globalThis==="object"?globalThis:this,function(M){
  "use strict";
  const roles=["Primary Substitute","First Backup","Second Backup"];
  const phases=["pending","confirmed","exhausted","emergency","reopened","cancelled"];
  const states=["pending","accepted","declined","withdrawn"];
  const fail=error=>({error});
  const cents=v=>{
    if((typeof v!=="number"&&typeof v!=="string")||!String(v).trim()||(typeof v==="string"&&!/^\d+(?:\.\d{1,2})?$/.test(v.trim())))return null;
    const n=Number(v),c=Math.round(n*100);
    return Number.isFinite(n)&&n>=0&&c<=100000000&&Math.abs(n*100-c)<0.00001?c:null;
  };
  const copy=s=>JSON.parse(JSON.stringify(s));
  const parties=["studio","teacher"];
  const opposite=party=>party==="studio"?"teacher":"studio";
  const money=c=>"$"+(c/100).toFixed(2);
  function validTerm(t){
    const n=t.term;
    return !!n&&Number.isInteger(n.amountCents)&&n.amountCents>=0&&n.amountCents<=100000000&&Number.isInteger(n.revision)&&n.revision>=1&&n.revision<=100000&&parties.includes(n.proposer)&&["open","agreed","declined"].includes(n.status)&&
      (n.status==="agreed"?n.acceptedBy===opposite(n.proposer):n.acceptedBy===null)&&
      (["accepted","withdrawn"].includes(t.status)?n.status==="agreed":t.status==="declined"?n.status==="declined":n.status!=="declined");
  }
  function valid(s){
    if(!s||![1,2].includes(s.version)||!phases.includes(s.phase)||!Number.isInteger(s.offerCents)||s.offerCents<0||s.offerCents>100000000||!Array.isArray(s.lineup)||!s.lineup.length||s.lineup.length>3||!Array.isArray(s.history)||!s.history.every(h=>typeof h==="string")||new Set(s.lineup.map(x=>x?.id)).size!==s.lineup.length)return false;
    if(!s.lineup.every((x,i)=>x&&typeof x.id==="string"&&x.id&&typeof x.name==="string"&&x.name&&x.role===roles[i]&&states.includes(x.status)&&(s.version===1||validTerm(x))))return false;
    if(s.phase==="pending")return s.active===null&&s.lastActive===null&&s.lineup.every(x=>x.status!=="withdrawn");
    if(s.phase==="confirmed")return Number.isInteger(s.active)&&s.active>=0&&s.active<s.lineup.length&&s.lastActive===s.active&&s.lineup[s.active].status==="accepted"&&s.lineup.every((x,i)=>i<s.active?x.status==="withdrawn":["accepted","withdrawn"].includes(x.status));
    return s.active===null&&Number.isInteger(s.lastActive)&&s.lastActive>=0&&s.lastActive<s.lineup.length&&s.lineup.every(x=>x.status==="withdrawn");
  }
  function create(ids,matches,pay,previous=null){
    if(previous&&(!valid(previous)||!["pending","reopened"].includes(previous.phase)))return fail("Only a pending or reopened demo request can receive a new lineup.");
    const offer=previous?previous.offerCents:cents(pay);
    if(offer===null)return fail("Enter valid proposed total pay.");
    const r=M.lineup(ids,matches);
    if(r.error)return r;
    const lineup=r.lineup.filter(Boolean).map(t=>({id:String(t.id),name:t.name,role:t.role,status:"pending",term:{amountCents:offer,revision:1,proposer:"studio",status:"open",acceptedBy:null}}));
    const history=previous?[...previous.history]:[];
    history.push("Studio selected a demo lineup and proposed "+money(offer)+" total class pay if called to teach; each candidate must agree to pay and accept their role.");
    const state={version:2,phase:"pending",offerCents:offer,lineup,active:null,lastActive:null,history};
    return valid(state)?{state}:fail("Invalid candidate lineup.");
  }
  function transition(state,action,matches=[]){
    if(!valid(state))return fail("Invalid saved demo coverage state; no change made.");
    if(!action||typeof action.type!=="string")return fail("Unknown demo action.");
    const s=copy(state),i=s.lineup.findIndex(x=>x.id===String(action.id));
    const done=event=>{s.history.push(event);return valid(s)?{state:s}:fail("Invalid transition; no change made.");};
    const t=i>=0?s.lineup[i]:null;
    const term=s.version===2?t?.term:null;
    if(["counter","studioOfferResponse"].includes(action.type)){
      if(s.phase!=="pending"||!t||t.status!=="pending"||!term||term.status!=="open"||action.expectedRevision!==term.revision)return fail("Offer is no longer current. Refresh the demo negotiation.");
      if(action.type==="counter"){
        if(!parties.includes(action.actor)||action.actor!==opposite(term.proposer))return fail("Only the recipient of the current offer can counter.");
        const amount=cents(action.pay);
        if(amount===null||amount===term.amountCents||term.revision>=100000)return fail("Enter a different valid total class pay, with no more than two decimal places.");
        t.term={amountCents:amount,revision:term.revision+1,proposer:action.actor,status:"open",acceptedBy:null};
        return done(t.role+" — simulated "+action.actor+" counteroffer of "+money(amount)+" (offer "+t.term.revision+").");
      }
      if(term.proposer!=="teacher"||!["accepted","declined"].includes(action.response))return fail("Studio can respond only to an outstanding teacher counteroffer.");
      if(action.response==="declined"){term.status="declined";t.status="declined";return done(t.role+" — studio declined the simulated counteroffer.");}
      term.status="agreed";term.acceptedBy="studio";
      return done(t.role+" — studio accepted teacher counteroffer of "+money(term.amountCents)+". Pay mutually agreed; teacher role acceptance still required.");
    }
    if(action.type==="respond"){
      if(s.phase!=="pending"||!t||t.status!=="pending"||!["accepted","declined"].includes(action.response))return fail("Only a pending candidate can respond once.");
      if(term){
        if(action.expectedRevision!==term.revision)return fail("Offer is no longer current. Refresh the demo negotiation.");
        if(action.response==="declined"){
          term.status="declined";term.acceptedBy=null;t.status="declined";
          return done(t.role+" — "+t.name+" simulated declining the role or rate.");
        }
        if(term.status==="open"&&term.proposer!=="studio")return fail("Studio must respond to the teacher counteroffer first.");
        if(term.status==="open"){term.status="agreed";term.acceptedBy="teacher";}
        if(term.status!=="agreed")return fail("Mutual pay agreement is required before role acceptance.");
        t.status="accepted";
        return done(t.role+" — "+t.name+" simulated accepting the role and mutually agreed "+money(term.amountCents)+" class pay.");
      }
      // Preserve previous v1 demo records; no monetary agreement is inferred.
      t.status=action.response;
      return done(t.role+" — "+t.name+" simulated "+action.response+" (legacy demo; no negotiated rate recorded).");
    }
    if(action.type==="approve"){
      if(s.phase!=="pending"||!s.lineup.every(t=>t.status==="accepted"&&(s.version===1||t.term.status==="agreed")))return fail("Every selected candidate must accept their role and (for new simulations) mutually agree to pay before studio approval.");
      if(!Array.isArray(matches)||matches.some(t=>!t))return fail("Current matches could not be verified.");
      const current=new Map(matches.map(t=>[String(t.id),t.name]));
      if(s.lineup.some(t=>current.get(t.id)!==t.name))return fail("A candidate is no longer eligible. Replace the lineup and obtain fresh acceptances.");
      s.phase="confirmed";s.active=0;s.lastActive=0;
      return done("Studio simulated final approval; primary active, accepted backups on standby. No payment created.");
    }
    if(action.type==="withdraw"){
      if(s.phase!=="confirmed"||i<0||s.lineup[i].status!=="accepted")return fail("Only a confirmed active or standby candidate may withdraw.");
      const label=s.lineup[i].role;
      s.lineup[i].status="withdrawn";
      if(i!==s.active)return done(label+" withdrew from simulated standby.");
      const next=s.lineup.findIndex((x,j)=>j>i&&x.status==="accepted");
      if(next>=0){s.active=next;s.lastActive=next;return done(label+" withdrew; simulated handoff to "+s.lineup[next].role+".");}
      s.active=null;s.phase="exhausted";s.lastActive=i;
      return done(label+" withdrew; no confirmed backup remains. Emergency action is available to the last active substitute.");
    }
    if(action.type==="emergency"){
      if(s.phase!=="exhausted"||i!==s.lastActive)return fail("The last active substitute can trigger emergency recovery only after coverage is exhausted.");
      s.phase="emergency";
      return done(s.lineup[i].role+" triggered simulated emergency recovery. Studio decision required; no real alert sent.");
    }
    if(action.type==="reopen"){
      if(s.phase!=="emergency")return fail("Studio must await an emergency request before reopening.");
      const offer=action.pay===undefined?s.offerCents:cents(action.pay);
      if(offer===null||offer<s.offerCents)return fail("Revised total pay must be valid and at least the prior offer.");
      s.offerCents=offer;s.phase="reopened";
      return done("Studio simulated emergency opportunity repost at $"+(offer/100).toFixed(2)+". No real blast or payment. New lineup needs fresh acceptances.");
    }
    if(action.type==="cancel"){
      if(s.phase!=="emergency")return fail("Studio cancellation decision is available after emergency recovery is triggered.");
      s.phase="cancelled";
      return done("Studio simulated class cancellation; studio remains responsible for communicating with families. No notification sent.");
    }
    return fail("Unknown demo action.");
  }
  return {create,transition,valid};
});
