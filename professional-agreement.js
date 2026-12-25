/* CONNECT 623 — draft professional conduct agreement, local demo only. */
(function () {
  "use strict";
  const VERSION = "2026-12-17-draft-1";
  const TERMS = {
    teacher: [
      ["Professional responsibilities", "Provide accurate qualifications, honor accepted assignments, follow host studio policies, protect student safety and confidential information, and notify the studio promptly of cancellations."],
      ["Protect the host studio and dancers", "While substituting, do not promote or discuss your home studio or other studios where you teach with dancers or families. Do not distribute promotional materials, invite dancers to outside classes, workshops or auditions, seek personal contact details for recruitment, or encourage transfers. If asked about outside programs, politely redirect the question to host studio management. Private disclosures to the owner for credential checks or safety are permitted."],
      ["Professional boundaries", "Focus on the assigned class; even unintended promotion can undermine trust. Do not misuse assignment access, confidential rosters or communications to recruit dancers, families or staff. This does not limit lawful independent employment, protected communications or reporting concerns."]
    ],
    studio: [
      ["Studio responsibilities", "Provide accurate assignment details, a safe teaching environment, honor agreed compensation, protect teacher privacy and communicate changes promptly."],
      ["Respect teacher relationships", "Do not misuse substitute assignments, confidential contacts or the coverage system to pressure teachers to abandon commitments or obtain another studio’s confidential staff, student or operational information."],
      ["Freedom to work", "No restriction on lawful hiring, independent job applications, recruitment or a teacher’s ability to accept other employment. Do not coordinate hiring or pay decisions with other studios. This policy addresses conduct and misuse of access, not employment mobility."]
    ]
  };
  const COMMON = "Reports of misconduct should receive a fair review. Warnings or account restrictions may be considered for proven misuse, consistent with applicable law; independent employment choices are not misconduct.";
  const key = (role,email) => "connect623.agreement." + role + "." + email.trim().toLowerCase() + "." + VERSION;
  const normalize = s => String(s || "").trim().replace(/\s+/g," ").toLowerCase();
  const validIdentity=(role,name,email)=>Object.prototype.hasOwnProperty.call(TERMS,role)&&typeof name==="string"&&!!normalize(name)&&typeof email==="string"&&/^[^\s@]+@[^\s@]+$/.test(email.trim());
  function get(role,name,email) {
    if(!validIdentity(role,name,email))return null;
    try {
      const r = JSON.parse(localStorage.getItem(key(role,email)) || "null");
      return r && r.version === VERSION && r.role === role && normalize(r.name) === normalize(name) &&
        r.email === email.trim().toLowerCase() && r.acknowledged === true &&
        normalize(r.signature) === normalize(name) && Number.isFinite(Date.parse(r.signedAt)) ? r : null;
    } catch (_) { return null; }
  }
  const style = document.createElement("style");
  style.textContent = `
    #connectAgreement { width:min(92vw,640px); max-height:90vh; overflow:auto; background:#10243c;color:#fff;border:1px solid #52749a;border-radius:16px;padding:20px; }
    #connectAgreement::backdrop {background:rgba(0,0,0,.84)}
    #connectAgreement h2,#connectAgreement h3 {color:#b9d8ff}
    #connectAgreement input[type=checkbox]{width:20px;min-width:20px;margin:3px 0;display:inline-block;height:20px;accent-color:#3985df}
    #connectAgreement .agreement-check{display:flex;align-items:flex-start;gap:10px}
    #connectAgreement .agreement-note{font-size:14px;color:#ffd580}
    #connectAgreement p{margin:10px 0}
    @media print {body > *:not(#connectAgreement){display:none!important} #connectAgreement[open]{position:static;width:auto;max-height:none;max-width:none;border:0;color:black;background:white;padding:0;overflow:visible} #connectAgreement h2,#connectAgreement h3,#connectAgreement .agreement-note{color:black} #connectAgreement button,#connectAgreement form{display:none!important} #connectAgreement::backdrop{display:none}}
  `;
  document.head.appendChild(style);
  function element(parent,tag,content) {
    const e = document.createElement(tag);
    if (content) e.textContent = content;
    parent.append(e); return e;
  }
  function makeDialog(role,name,email,record,onAccepted) {
    document.getElementById("connectAgreement")?.remove();
    const d = element(document.body,"dialog"); d.id="connectAgreement";
    element(d,"h2",role==="teacher"?"Teacher Professional Conduct & Liability Agreement":"Studio Professional Conduct & Liability Agreement");
    element(d,"p","Respect the Studio. Respect the Opportunity.");
    const note=element(d,"p","DEVELOPMENT PREVIEW — fictional test data only. Draft pending legal review; not a binding production agreement. Signed demonstration records stay in this browser."); note.className="agreement-note";
    element(d,"p","Agreement version: "+VERSION);
    for (const [heading,copy] of TERMS[role]) {element(d,"h3",heading);element(d,"p",copy);}
    element(d,"h3","Fair review");element(d,"p",COMMON);
    if(record){
      element(d,"p","Demo signature: "+record.signature);
      element(d,"p","Signed: "+new Date(record.signedAt).toLocaleString("en-US",{hour12:true}));
      element(d,"p","I acknowledge the terms and professional conduct requirements.");
      const print=element(d,"button","Print / Save PDF");print.type="button";print.onclick=()=>window.print();
      const close=element(d,"button","Close");close.type="button";close.onclick=()=>d.close();
    } else {
      const f=element(d,"form");
      const signedLabel=element(f,"label","Type your full legal name (fictional demo)");signedLabel.htmlFor="connectSignature";
      const sig=element(f,"input");sig.id="connectSignature";sig.autocomplete="off";sig.required=true;sig.maxLength=160;
      const checkLabel=element(f,"label");checkLabel.className="agreement-check";
      const check=element(checkLabel,"input");check.type="checkbox";check.required=true;check.id="connectAcknowledgment";
      element(checkLabel,"span","I have read and acknowledge the agreement, including the professional conduct and dancer protection rules.");
      const status=element(f,"p");status.setAttribute("role","alert");
      const sign=element(f,"button","Sign Demo Agreement & Continue");sign.type="submit";
      const back=element(f,"button","Back to Registration");back.type="button";back.className="secondary"; back.onclick=()=>d.close();
      f.onsubmit=(event)=>{
        event.preventDefault();
        if (!check.checked || !normalize(name) || normalize(sig.value)!==normalize(name)) {status.textContent="Check the acknowledgment and type the same full name as your registration.";return;}
        const receipt={version:VERSION,role,name,email:email.trim().toLowerCase(),signature:sig.value.trim(),acknowledged:true,signedAt:new Date().toISOString()};
        try {localStorage.setItem(key(role,email),JSON.stringify(receipt)); if(!get(role,name,email)) throw Error("save failed");}
        catch (_) {status.textContent="Unable to save your demo signature. Dashboard remains locked.";return;}
        d.close(); onAccepted();
      };
    }
    d.addEventListener("close",()=>d.remove());
    d.showModal();
  }
  function requireAgreement(role,name,email,onAccepted){
    if(!validIdentity(role,name,email)||typeof onAccepted!=="function")return false;
    if(get(role,name,email)) return true;
    makeDialog(role,name,email,null,onAccepted);
    return false;
  }
  function showReceipt(role,name,email){
    const record=get(role,name,email);
    if(record) makeDialog(role,name,email,record,()=>{});
  }
  window.Connect623Agreement={require:requireAgreement,has:(role,name,email)=>!!get(role,name,email),receipt:showReceipt};
})();
