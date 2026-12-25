/* CONNECT 623 development-only matching engine. No network or booking side effects. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.Connect623Matching=api;
})(typeof globalThis==="object"?globalThis:this,function(){
  "use strict";
  const demoTeachers = [
    {
      id: 1,
      name: "Alex Reed (Demo)",
      city: "Naperville",
      state: "Illinois",
      zip: "60540",
      genres: ["Hip Hop", "Jazz"],
      experience: 12,
      rate: 50,
      radius: 30,
      days: [1, 2, 3, 4, 5],
      start: "15:00",
      end: "21:00"
    },
    {
      id: 2,
      name: "Jordan Vale (Demo)",
      city: "Aurora",
      state: "Illinois",
      zip: "60505",
      genres: ["Hip Hop", "Contemporary"],
      experience: 8,
      rate: 45,
      radius: 25,
      days: [1, 2, 3, 4, 5, 6],
      start: "14:00",
      end: "21:00"
    },
    {
      id: 3,
      name: "Morgan Lane (Demo)",
      city: "Oswego",
      state: "Illinois",
      zip: "60543",
      genres: ["Hip Hop", "Jazz", "Tap"],
      experience: 15,
      rate: 60,
      radius: 40,
      days: [1, 2, 3, 4, 5],
      start: "15:00",
      end: "22:00"
    },
    {
      id: 4,
      name: "Taylor Quinn (Demo)",
      city: "Plainfield",
      state: "Illinois",
      zip: "60544",
      genres: ["Ballet", "Lyrical"],
      experience: 10,
      rate: 55,
      radius: 20,
      days: [1, 3, 5, 6],
      start: "09:00",
      end: "20:00"
    },
    {
      id: 5,
      name: "Casey Blake (Demo)",
      city: "Bolingbrook",
      state: "Illinois",
      zip: "60440",
      genres: ["Hip Hop", "Musical Theater"],
      experience: 6,
      rate: 40,
      radius: 35,
      days: [2, 4, 6, 0],
      start: "12:00",
      end: "20:00"
    },
    {
      id: 6,
      name: "Riley Woods (Demo)",
      city: "Wheaton",
      state: "Illinois",
      zip: "60187",
      genres: ["Contemporary", "Jazz", "Lyrical"],
      experience: 18,
      rate: 65,
      radius: 40,
      days: [1, 2, 3, 4, 5],
      start: "10:00",
      end: "21:00"
    },
    {
      id: 7,
      name: "Jamie Park (Demo)",
      city: "Lisle",
      state: "Illinois",
      zip: "60532",
      genres: ["Tap", "Musical Theater", "Jazz"],
      experience: 9,
      rate: 45,
      radius: 25,
      days: [1, 2, 3, 4, 5, 6],
      start: "14:00",
      end: "21:00"
    },
    {
      id: 8,
      name: "Avery Stone (Demo)",
      city: "Rockford",
      state: "Illinois",
      zip: "61101",
      genres: ["Hip Hop", "Jazz", "Acro"],
      experience: 11,
      rate: 55,
      radius: 15,
      days: [0, 1, 2, 3, 4, 5, 6],
      start: "09:00",
      end: "22:00"
    }
  ];
  const locations = {
    naperville: [41.7508, -88.1535],
    aurora: [41.7606, -88.3201],
    oswego: [41.6828, -88.3515],
    plainfield: [41.6322, -88.2120],
    bolingbrook: [41.6986, -88.0684],
    wheaton: [41.8661, -88.1070],
    lisle: [41.8011, -88.0748],
    rockford: [42.2711, -89.0940]
  };
  const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const norm=v=>typeof v==="string"?v.trim().toLowerCase().replace(/[-\s]+/g," "):"";
  const nameKey=v=>norm(typeof v==="string"?v.replace(/\s*\(demo\)$/i,""):"");
  const time=v=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):NaN;
  const number=v=>typeof v==="number"||(typeof v==="string"&&v.trim())?Number(v):NaN;
  function weekday(date){
    if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return -1;
    const d=new Date(date+"T12:00:00Z");
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date?d.getUTCDay():-1;
  }
  function isAvailable(date,start,end,weekly,exceptions){
    const day=weekday(date),from=time(start),to=time(end);
    if(day<0||!(to>from)||!Array.isArray(weekly)||!Array.isArray(exceptions))return false;
    if(exceptions.some(x=>!x||weekday(x.date)<0||!["available","unavailable"].includes(x.type)))return false;
    const overrides=exceptions.filter(x=>x.date===date);
    if(overrides.length>1||overrides.some(x=>x.type==="unavailable"))return false;
    const entries=weekly.filter(x=>x&&x.day===days[day]);
    if(!overrides.length&&entries.length!==1)return false;
    const slots=overrides.length?overrides[0].slots:entries[0].slots;
    if(!Array.isArray(slots)||slots.some(x=>!x||!(time(x.end)>time(x.start))))return false;
    let cursor=from;
    for(const slot of slots.slice().sort((a,b)=>time(a.start)-time(b.start))){
      const a=time(slot.start),b=time(slot.end);
      if(b<=cursor)continue;
      if(a>cursor)break;
      cursor=b;
      if(cursor>=to)return true;
    }
    return false;
  }
  function point(city,state){
    if(!["il","illinois"].includes(norm(state)))return null;
    const key=norm(city);
    return Object.prototype.hasOwnProperty.call(locations,key)?locations[key]:null;
  }
  function distance(a,b){
    const rad=n=>n*Math.PI/180;
    const h=Math.sin(rad(b[0]-a[0])/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2;
    return 3958.8*2*Math.asin(Math.sqrt(Math.min(1,h)));
  }
  function localCandidate(profile,exceptions){
    if(!profile||!profile.teacherName)return null;
    return {id:"local",name:profile.teacherName,city:profile.city,state:profile.state,
      genres:String(profile.genres||"").split(/[,;\n]+/),experience:profile.experience,rate:profile.rate,
      radius:profile.radius,weeklyAvailability:profile.weeklyAvailability,exceptions,isDemo:true,local:true};
  }
  function evaluate(request,studio,teacher,requester){
    if(!request||!studio||!teacher||!norm(request.genre)||weekday(request.date)<0||!(time(request.end)>time(request.start)))return {reason:"invalid request"};
    if(!nameKey(teacher.name))return {reason:"invalid teacher"};
    if(nameKey(requester)&&nameKey(requester)===nameKey(teacher.name))return {reason:"requesting teacher"};
    if(!Array.isArray(teacher.genres)||!teacher.genres.some(g=>norm(g)===norm(request.genre)))return {reason:"genre"};
    const week=teacher.weeklyAvailability??(Array.isArray(teacher.days)?days.map((day,i)=>({day,slots:teacher.days.includes(i)?[{start:teacher.start,end:teacher.end}]:[]})):null);
    const exceptions=teacher.exceptions??[];
    if(!isAvailable(request.date,request.start,request.end,week,exceptions))return {reason:"availability or blackout"};
    const a=point(studio.city,studio.state),b=point(teacher.city,teacher.state),radius=number(teacher.radius),rate=number(teacher.rate);
    if(!a||!b||!Number.isFinite(radius)||radius<0)return {reason:"unknown travel radius or location"};
    const miles=distance(a,b);
    if(miles>radius)return {reason:"outside travel radius"};
    if(!Number.isFinite(rate)||rate<0)return {reason:"unknown hourly rate"};
    const total=Math.round(rate*(time(request.end)-time(request.start))/60*100)/100;
    const hasPay=request.pay!==undefined&&request.pay!==null;
    const pay=number(request.pay);
    if(hasPay&&(!Number.isFinite(pay)||pay<0||Math.round(pay*100)<Math.round(total*100)))return {reason:"proposed pay below estimated rate"};
    return {match:{...teacher,distance:miles,estimatedTotal:total,budgetChecked:hasPay}};
  }
  function find(request,studio,candidates,requester){
    const seen=new Set(),matches=[];
    for(const teacher of candidates||[]){
      if(!teacher||teacher.id===undefined||teacher.id===null||seen.has(String(teacher.id)))continue;
      seen.add(String(teacher.id));
      const result=evaluate(request,studio,teacher,requester);
      if(result.match)matches.push(result.match);
    }
    return matches.sort((a,b)=>a.distance-b.distance||a.estimatedTotal-b.estimatedTotal||String(a.id).localeCompare(String(b.id)));
  }
  const roles=["Primary Substitute","First Backup","Second Backup"];
  function lineup(ids,matches){
    if(!Array.isArray(ids)||ids.length!==3||!ids[0])return {error:"Please select a primary substitute first."};
    if(ids[2]&&!ids[1])return {error:"Please select your first backup before your second backup."};
    const chosen=ids.filter(Boolean).map(String);
    if(new Set(chosen).size!==chosen.length)return {error:"Each substitute must be a different teacher."};
    const map=new Map(matches.map(t=>[String(t.id),t]));
    if(chosen.some(id=>!map.has(id)))return {error:"A selected substitute is no longer eligible. Please refresh your matches."};
    return {lineup:ids.map((id,index)=>id?{id:map.get(String(id)).id,name:map.get(String(id)).name,role:roles[index],status:"Pending Approval and Acceptance"}:null)};
  }
  return {demoTeachers:demoTeachers.map(t=>({...t,isDemo:true})),isAvailable,localCandidate,evaluate,find,lineup};
});
