/* Landing interactions only. The 623 shortcut is not an authentication factor. */
(function(){
  "use strict";
  const palette=document.getElementById("paletteDialog");
  const owner=document.getElementById("ownerDialog");
  const options=[...palette.querySelectorAll("[data-theme]")];
  function markSelected(){const current=window.Connect623Theme.read();options.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.theme===current)));}
  document.getElementById("scheme").addEventListener("click",()=>{markSelected();if(!palette.open)palette.showModal();});
  palette.addEventListener("click",event=>{if(event.target===palette)palette.close();});
  options.forEach(button=>button.addEventListener("click",()=>{if(window.Connect623Theme.choose(button.dataset.theme)){markSelected();palette.close();}}));
  document.getElementById("ownerEntry").addEventListener("click",()=>{if(!owner.open)owner.showModal();});
  document.getElementById("dismissOwner").addEventListener("click",()=>owner.close());
})();
