// Botão "Minimizar" em cada painel e "Esconder tudo" para deixar só o 3D.
// Uso: <script src="minimizar.js" data-paineis="seletor=Nome;..." data-tudo="seletor,..."></script>
(()=>{
const cfg=document.currentScript.dataset;
const css=document.createElement('style');
css.textContent=`
.min-btn{display:block !important;grid-column:1/-1;align-self:flex-end;justify-self:end;width:max-content;flex:none;margin:0 0 4px auto;min-height:32px;padding:4px 10px;border:1px solid #8a948f;border-radius:6px;background:#262c2a;color:#eef2ee;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;pointer-events:auto}
.min-btn:focus-visible{outline:2px solid #9fd0b8;outline-offset:2px}
[data-min="true"]{width:max-content !important;max-width:100% !important;height:max-content !important;min-height:0 !important;padding:0 !important;background:none !important;border:0 !important;box-shadow:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;overflow:visible !important;pointer-events:none !important;font-size:0 !important}
[data-min="true"]>:not(.min-btn){display:none !important}
[data-min="true"]>.min-btn{margin:0}
.pick:has(>.hint)>.min-btn{display:none !important}
.head>.min-btn{margin:0 auto 4px 0;align-self:flex-start;justify-self:start}
.min-tudo{position:fixed;top:8px;right:8px;z-index:50}
body.sem-paineis :is(${cfg.tudo||'.min-nada'}){display:none !important}
`;
document.head.append(css);
function botao(painel,nome){
  const b=document.createElement('button');
  b.type='button';b.className='min-btn';
  const rotulo=()=>{const min=painel.dataset.min==='true';b.textContent=(min?'Mostrar ':'Minimizar ')+nome;b.setAttribute('aria-expanded',!min);};
  b.onclick=e=>{e.stopPropagation();painel.dataset.min=painel.dataset.min!=='true';rotulo();};
  rotulo();
  const poe=()=>{if(b.parentNode!==painel)painel.prepend(b);};
  poe();
  // há painéis que têm o conteúdo reescrito pela página
  new MutationObserver(poe).observe(painel,{childList:true});
}
for(const item of (cfg.paineis||'').split(';')){
  const [seletor,nome]=item.split('=');
  if(seletor)document.querySelectorAll(seletor).forEach(p=>botao(p,nome||'painel'));
}
if(cfg.tudo){
  const t=document.createElement('button');
  t.type='button';t.className='min-btn min-tudo';t.textContent='Esconder tudo';t.setAttribute('aria-pressed','false');
  t.onclick=()=>{const s=document.body.classList.toggle('sem-paineis');t.textContent=s?'Mostrar tudo':'Esconder tudo';t.setAttribute('aria-pressed',s);};
  document.body.append(t);
}
})();
