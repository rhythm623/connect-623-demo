/* Presentation preference only; never authentication or authorization. */
(function(){
  "use strict";
  const key="connect623.color-scheme.v1", themes=Object.freeze(["blue","red","orange","gold","green","purple","pink","platinum"]);
  const colors=Object.freeze({blue:"#071426",red:"#200d16",orange:"#21140a",gold:"#1b1609",green:"#081d17",purple:"#171126",pink:"#210f20",platinum:"#191d23"});
  function valid(theme){return themes.includes(theme);}
  function read(){try{const item=localStorage.getItem(key);return valid(item)?item:"blue";}catch{return "blue";}}
  function apply(theme,persist=false){if(!valid(theme))return false;document.documentElement.dataset.connectTheme=theme;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",colors[theme]);if(persist){try{localStorage.setItem(key,theme);}catch{}}return true;}
  apply(read());
  window.Connect623Theme=Object.freeze({themes,read,choose:theme=>apply(theme,true)});
  window.addEventListener("storage",event=>{if(event.key===key||event.key===null)apply(read());});
  window.addEventListener("pageshow",()=>apply(read()));
})();
