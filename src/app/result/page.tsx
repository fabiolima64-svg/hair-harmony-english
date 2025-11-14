import { Suspense } from 'react';
import ResultClient from './ResultClient';

// Evita pré-render estático; mantém como página única do app
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export default function ResultPage() {
  return (
    <>
      <Suspense fallback={
        <div className="hh-results-wrap">
          <div className="hh-results-card">Loading results…</div>
        </div>
      }>
        <ResultClient />
      </Suspense>
      
      <script dangerouslySetInnerHTML={{
        __html: `
(function(){
  // ---------- 1) Detectar estação ----------
  const qs = new URLSearchParams(location.search);
  let season = (qs.get('season') || localStorage.getItem('hhSeason') || '').toLowerCase();
  if (!season) {
    const m = (document.body.textContent||'').toLowerCase().match(/\\b(spring|summer|autumn|winter)\\b/);
    if (m) season = m[1];
  }
  if (!['spring','summer','autumn','winter'].includes(season)) season = 'winter';

  // ---------- 2) Mapear PDFs do Drive ----------
  const DRIVE = {
    spring:"https://drive.google.com/file/d/1pWvcD-rMgWPSwFZVel3CUJCZx5rF3AZ_/view?usp=sharing",
    summer:"https://drive.google.com/file/d/1QVXHuP4cWhBqWPv_LthyksIT0Ql-n9XB/view?usp=sharing",
    autumn:"https://drive.google.com/file/d/1MFJ34KIvvSQJneooc_Goyjqe_yYtyj-7/view?usp=sharing",
    winter:"https://drive.google.com/file/d/1sO2MifVy1hkUfJT-vt4DrSsd-LcH32rS/view?usp=sharing",
  };
  function toPreview(u){
    const id = (u.match(/\\/d\\/([^/]+)/)||[])[1];
    return id ? \`https://drive.google.com/file/d/\${id}/preview\` : u;
  }
  const pdfUrl = toPreview(DRIVE[season] || DRIVE.winter);

  // ---------- 3) Utilitários ----------
  function normalize(t){ return String(t||'').replace(/\\s+/g,' ').trim().toLowerCase(); }
  const targets = [
    "download my color guide (pdf)",
    "download my color guide",
    "download color guide",
  ];

  function enhanceAnchor(a){
    if (!a) return;
    a.setAttribute('href', pdfUrl);
    a.setAttribute('target','_blank');
    a.setAttribute('rel','noopener');
    a.style.pointerEvents = 'auto';
    a.addEventListener('click', function(ev){
      const w = window.open(pdfUrl,'_blank','noopener');
      if (!w || w.closed) { ev.preventDefault(); location.href = pdfUrl; }
    }, {capture:true});
  }

  function enhanceButtonLike(el){
    if (!el) return;
    el.style.cursor = 'pointer';
    el.addEventListener('click', function(){
      const w = window.open(pdfUrl,'_blank','noopener');
      if (!w || w.closed) location.href = pdfUrl;
    }, {capture:true});
  }

  // ---------- 4) Tentar por id ----------
  function tryWireById(){
    const btn = document.getElementById('hhDownloadBtn');
    if (!btn) return false;
    if (btn.tagName.toLowerCase()==='a') enhanceAnchor(btn);
    else enhanceButtonLike(btn);
    return true;
  }

  // ---------- 5) Tentar por texto (sem mexer no HTML) ----------
  function tryWireByText(root){
    const walker = document.createTreeWalker(root||document.body, NodeFilter.SHOW_ELEMENT, null);
    let best = null, bestScore = -1;
    while(walker.nextNode()){
      const el = walker.currentNode;
      const text = normalize(el.textContent);
      if (!text) continue;
      // Score rudimentar para preferir quem contém as frases alvo
      const score = targets.reduce((s,t)=> s + (text.includes(t)?1:0), 0);
      if (score>bestScore) { bestScore = score; best = el; }
    }
    if (!best || bestScore<=0) return false;
    if (best.tagName && best.tagName.toLowerCase()==='a') enhanceAnchor(best);
    else enhanceButtonLike(best);
    return true;
  }

  // ---------- 6) Execução + fallbacks (inclui Shadow DOM) ----------
  function wireAll(){
    if (tryWireById()) return true;
    if (tryWireByText(document)) return true;
    // Verificar possíveis Shadow Roots superficiais
    const hosts = document.querySelectorAll('*');
    for (const host of hosts){
      if (host.shadowRoot && tryWireByText(host.shadowRoot)) return true;
    }
    return false;
  }

  if (!wireAll()){
    const mo = new MutationObserver(()=>{
      if (wireAll()) mo.disconnect();
    });
    mo.observe(document.documentElement, {childList:true, subtree:true});
    setTimeout(()=>mo.disconnect(), 12000);
  }
})();
        `
      }} />
    </>
  );
}