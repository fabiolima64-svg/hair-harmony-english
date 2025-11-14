'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { Download } from 'lucide-react';

type Season = 'spring' | 'summer' | 'autumn' | 'winter';

const PDF_BY_SEASON: Record<Season, string> = {
  spring: 'https://drive.google.com/file/d/1pWvcD-rMgWPSwFZVel3CUJCZx5rF3AZ_/view?usp=sharing',
  summer: 'https://drive.google.com/file/d/1QVXHuP4cWhBqWPv_LthyksIT0Ql-n9XB/view?usp=sharing',
  autumn: 'https://drive.google.com/file/d/1MFJ34KIvvSQJneooc_Goyjqe_yYtyj-7/view?usp=sharing',
  winter: 'https://drive.google.com/file/d/1sO2MifVy1hkUfJT-vt4DrSsd-LcH32rS/view?usp=sharing',
};

function toDirectDownload(url: string) {
  const m = url.match(/\/d\/([^/]+)/);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : url;
}

function openInNewTab(url: string) {
  // tenta popup (gesto do usuário), senão fallback
  const w = window.open(url, '_blank', 'noopener');
  if (w && !w.closed) { 
    try { w.opener = null; } catch(_) {} 
    return; 
  }
  const a = document.createElement('a');
  a.href = url; 
  a.target = '_blank'; 
  a.rel = 'noopener noreferrer'; 
  a.style.display = 'none';
  document.body.appendChild(a); 
  a.click(); 
  a.remove();
  setTimeout(() => { window.location.href = url }, 80);
}

export default function ResultClient() {
  const params = useSearchParams();

  const success = params.get('success') === 'true';
  const cancel = params.get('cancel') === 'true';
  
  // origem da season: URL > localStorage > fallback
  const season = useMemo(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const fromUrl = urlParams.get('season');
    const fromStorage = localStorage.getItem('hh_result');

    let detectedSeason = (fromUrl || fromStorage || '').toLowerCase().trim();

    const validSeasons = ['spring', 'summer', 'autumn', 'winter'];
    if (!validSeasons.includes(detectedSeason)) {
      detectedSeason = ''; // nada válido encontrado
    }

    return detectedSeason as Season;
  }, [params]);
  
  const pdfUrl = useMemo(() => {
    const key = (season && season.toLowerCase()) as keyof typeof PDF_BY_SEASON;
    return PDF_BY_SEASON[key] || PDF_BY_SEASON.winter;
  }, [season]);
  const directUrl = useMemo(() => toDirectDownload(pdfUrl), [pdfUrl]);

  // Capitalizar season para exibição
  const capitalizedSeason = season.charAt(0).toUpperCase() + season.slice(1);

  const handleDownloadClick = (e: React.MouseEvent) => {
    e.preventDefault();
    openInNewTab(directUrl);
  };

  // Aplicar o layout fornecido pelo usuário
  useEffect(() => {
    // Adiciona o CSS fornecido
    const style = document.createElement('style');
    style.textContent = `
      /* Hair Harmony – Result page visual upgrade (no structural changes) */
      .hh-wrap {
        max-width: 880px; margin: 80px auto; padding: 0 20px;
        font-family: 'Montserrat', system-ui, -apple-system, sans-serif; color: #3a3a3a;
      }
      .hh-card {
        background: #fff; border: 1px solid #ece8ff; border-radius: 18px;
        box-shadow: 0 16px 48px rgba(42,42,42,.08);
        padding: clamp(28px, 5vw, 48px); text-align: center;
      }
      .hh-logo { margin-bottom: 8px; opacity: .9; }
      .hh-title {
        font-family: 'Gilda Display', serif; font-weight: 700;
        font-size: clamp(32px, 5vw, 44px); line-height: 1.15; color: #7c4dff;
        background: linear-gradient(90deg, #b58cff 0%, #ff8ad6 100%);
        -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
        margin: 6px 0 12px;
      }
      .hh-subtitle {
        font-family: 'Gilda Display', serif; font-weight: 600;
        font-size: clamp(18px, 2.6vw, 22px); color: #2a2a2a; margin: 0 0 18px;
      }
      .hh-headline {
        margin: 18px auto 18px; max-width: 680px;
      }
      .hh-headline .h1a { display:block; font-weight:800; font-size: clamp(18px, 2.8vw, 22px); color:#7c4dff; }
      .hh-headline .h1b { display:block; font-weight:900; font-size: clamp(24px, 4vw, 30px); letter-spacing:.3px;
        background: linear-gradient(90deg, #ff9adf 0%, #b9a7ff 100%); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color: transparent;
      }
      .hh-intro { max-width: 720px; margin: 0 auto 14px; color:#5b5b5b; }
      .hh-benefits { max-width: 680px; margin: 8px auto 22px; text-align: left; }
      .hh-benefits li { list-style: none; margin: 10px 0; padding-left: 28px; position: relative; }
      .hh-benefits li:before {
        content: ""; position: absolute; left: 0; top: 10px; width: 14px; height: 14px; border-radius: 50%;
        background: linear-gradient(90deg, #f6a6d6, #b9a7ff); box-shadow: 0 0 0 3px rgba(185,167,255,.18);
      }
      .hh-why {
        margin: 18px auto 26px; padding: 16px 18px; border-radius: 14px;
        background: linear-gradient(0deg, #faf8ff, #faf8ff);
        border: 1px solid #eee8ff; text-align: left; max-width: 720px;
      }
      .hh-why h3 { margin: 0 0 6px; font-weight: 800; color:#3a2a7a; font-size: clamp(16px, 2.4vw, 18px); }
      .hh-why p { margin: 0; color:#575757; line-height: 1.65; }
      .hh-cta { margin: 24px auto 10px; display:flex; justify-content:center; }
      /* Apenas aparência do botão já existente */
      .hh-btn {
        display:inline-flex; align-items:center; justify-content:center; gap:10px;
        background: linear-gradient(90deg, #f6a6d6, #b9a7ff);
        color:#fff !important; font-weight: 800; border: none; border-radius: 12px;
        padding: 14px 26px; box-shadow: 0 10px 28px rgba(185,167,255,.35); text-decoration:none;
        transition: transform .08s ease, filter .2s ease, box-shadow .2s ease;
      }
      .hh-btn:hover { filter: brightness(1.06); transform: translateY(-1px); box-shadow: 0 14px 34px rgba(185,167,255,.45); }
      .hh-support { color:#7e7e7e; font-size: 13px; margin: 6px 0 18px; }
      .hh-sign { color:#a06bdc; font-size: 13px; margin-top: 12px; }
    `;
    document.head.appendChild(style);

    // Adiciona as fontes necessárias
    const fontLink = document.createElement('link');
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Gilda+Display:wght@400;600;700&family=Montserrat:wght@400;600;700;800&display=swap';
    fontLink.rel = 'stylesheet';
    document.head.appendChild(fontLink);

    return () => {
      // Cleanup
      if (style.parentNode) document.head.removeChild(style);
      if (fontLink.parentNode) document.head.removeChild(fontLink);
    };
  }, []);

  return (
    <div className="hh-wrap">
      <div className="hh-card">
        <div className="hh-logo">
          {/* Logo space if needed */}
        </div>
        
        <div className="hh-title">Congratulations!</div>
        <div className="hh-subtitle">Your Personalized Hair Harmony Report</div>

        <div className="hh-headline">
          <span className="h1a">We've Discovered Your Perfect</span>
          <span className="h1b">Color Season!</span>
        </div>

        <p className="hh-intro">
          Get instant access to your detailed analysis, hair color guide, and beauty insights.
        </p>

        <ul className="hh-benefits">
          <li>Personalized hair color season analysis</li>
          <li>Complete hair color recommendations</li>
          <li>Instant digital delivery</li>
        </ul>

        <div className="hh-why">
          <h3>Why this fits you:</h3>
          <p>
            Based on your undertones, features, and preferences, you belong to the {season ? season.charAt(0).toUpperCase() + season.slice(1) : 'Finalize o quiz e o pagamento para ver seu resultado.'} palette. 
            Your guide will show the most flattering shades for your hair, skin and styling.
          </p>
        </div>

        <div className="hh-cta">
          {success && (
            <a
              id="hhDownloadBtn"
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDownloadClick}
              className="hh-btn"
            >
              <Download className="w-5 h-5" />
              Download My Color Guide (PDF)
            </a>
          )}
          
          {cancel && (
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">Payment not completed</h2>
              <p>You can try again when you're ready.</p>
            </div>
          )}

          {!success && !cancel && (
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">Awaiting payment</h2>
              <p>Finish the checkout to view your results.</p>
            </div>
          )}
        </div>

        <div className="hh-support">
          Your complete hair color recommendations and styling tips
        </div>
        
        <div className="hh-sign">
          With love, Hair Harmony
        </div>
      </div>
    </div>
  );
}