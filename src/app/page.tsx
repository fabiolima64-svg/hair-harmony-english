'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import { quizQuestions, type QuizQuestion, seasonPDFs, type ColorSeason } from '@/lib/quiz-data';
import { analyzeColorSeason, type QuizAnswers } from '@/lib/quiz-logic';

type Season = 'spring' | 'summer' | 'autumn' | 'winter';

// PDF mapping for results page
const PDF_BY_SEASON = {
  spring: "https://drive.google.com/file/d/1pWvcD-rMgWPSwFZVel3CUJCZx5rF3AZ_/view?usp=sharing",
  summer: "https://drive.google.com/file/d/1QVXHuP4cWhBqWPv_LthyksIT0Ql-n9XB/view?usp=sharing",
  autumn: "https://drive.google.com/file/d/1MFJ34KIvvSQJneooc_Goyjqe_yYtyj-7/view?usp=sharing",
  winter: "https://drive.google.com/file/d/1sO2MifVy1hkUfJT-vt4DrSsd-LcH32rS/view?usp=sharing",
};

// Utilidade segura para nova guia com fallbacks (Safari / iframe / bloqueio popup)
function openInNewTab(url: string) {
  // 1) Tenta popup direto (permitido pois é user-gesture: clique no botão)
  const w = window.open(url, '_blank', 'noopener');
  if (w && !w.closed) { try { w.opener = null; } catch(_) {} return; }

  // 2) Fallback: ancora invisível com target _blank
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();

  // 3) Último recurso: mesma aba
  setTimeout(() => { window.location.href = url; }, 50);
}

/** Deve usar a lógica já existente do quiz.
 *  No final, retornar sempre uma destas strings minúsculas.
 *  Se der indeterminado, usar 'winter' como fallback. */
function resolveSeasonFromAnswers(answers: QuizAnswers): Season {
  // USE a lógica existente do app para calcular a season.
  // Apenas garanta o retorno como 'spring' | 'summer' | 'autumn' | 'winter'.
  const season = analyzeColorSeason(answers);
  return (season ?? 'winter') as Season;
}

export default function HomePage() {
  const [currentStep, setCurrentStep] = useState<'landing' | 'quiz' | 'result-success' | 'result-cancel'>('landing');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [isLoading, setIsLoading] = useState(false);
  const [detectedSeason, setDetectedSeason] = useState<Season>('winter');
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [isClient, setIsClient] = useState(false);
  const quizRef = useRef<HTMLDivElement>(null);

  // Function to analyze answers with AI
  const analyzeWithAI = async (quizAnswers: QuizAnswers) => {
    try {
      const response = await fetch('/api/analyze-color', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: quizAnswers }),
      });

      if (!response.ok) {
        throw new Error('Analysis failed');
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('AI Analysis failed:', error);
      // Fallback to local analysis
      const season = resolveSeasonFromAnswers(quizAnswers);
      return {
        season,
        confidence: 75,
        reasoning: "Analysis completed using local method",
        pdfUrl: PDF_BY_SEASON[season]
      };
    }
  };

  // Check URL params on component mount
  useEffect(() => {
    setIsClient(true);
    
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success') === 'true';
    const cancel = urlParams.get('cancel') === 'true';

    if (success) {
      // User returned from successful payment - analyze their answers
      const savedAnswers = localStorage.getItem('quizAnswers');
      if (savedAnswers) {
        try {
          const parsedAnswers = JSON.parse(savedAnswers);
          setAnswers(parsedAnswers);
          
          // Analyze with AI
          analyzeWithAI(parsedAnswers).then((result) => {
            setAnalysisResult(result);
            setDetectedSeason(result.season);
            setCurrentStep('result-success');
            
            // Trigger confetti if available
            if (typeof window !== 'undefined' && (window as any).confetti) {
              setTimeout(() => {
                (window as any).confetti({
                  particleCount: 100,
                  spread: 70,
                  origin: { y: 0.6 }
                });
              }, 500);
            }
          });
        } catch (error) {
          console.error('Error parsing saved answers:', error);
          setCurrentStep('result-cancel');
        }
      } else {
        // No saved answers, redirect to quiz
        setCurrentStep('landing');
      }
    } else if (cancel) {
      setCurrentStep('result-cancel');
    }

    // Handler único do botão de download (não alterar lógica de season já calculada)
    const attachDownloadHandler = () => {
      const downloadBtn = document.getElementById('downloadPdf');
      if (!downloadBtn) return;

      // season já extraída da URL (?season=...) em outro trecho do app.
      // Aqui apenas lemos o valor final que o app já definiu.
      const params = new URLSearchParams(location.search);
      const currentSeason = (params.get('season') || 'winter').toLowerCase();

      const targetUrl = PDF_BY_SEASON[currentSeason as keyof typeof PDF_BY_SEASON] || PDF_BY_SEASON.winter;

      // Ajusta atributos do próprio link por segurança
      downloadBtn.setAttribute('href', targetUrl);
      downloadBtn.setAttribute('target', '_blank');
      downloadBtn.setAttribute('rel', 'noopener noreferrer');

      // Força abertura em nova aba com fallbacks e previne qualquer roteamento interno
      downloadBtn.addEventListener('click', (e) => {
        e.preventDefault();
        openInNewTab(targetUrl);
      }, { capture: true });
    };

    // Attach download handler
    attachDownloadHandler();
  }, []);

  const handleStartQuiz = () => {
    setCurrentStep('quiz');
    setTimeout(() => {
      quizRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleAnswer = (questionId: number, value: string) => {
    const newAnswers = { ...answers, [questionId]: value };
    setAnswers(newAnswers);
    
    // Save answers to localStorage for persistence through payment flow
    localStorage.setItem('quizAnswers', JSON.stringify(newAnswers));
  };

  const handleNext = () => {
    if (currentQuestion < quizQuestions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(prev => prev - 1);
    }
  };

  // Handler for "Get My Results" button (Question 11 only)
  const handleGetResults = () => {
    // Save answers before redirecting to Stripe
    localStorage.setItem('quizAnswers', JSON.stringify(answers));
    
    // Direcionar para o link do Stripe fornecido
    window.open('https://buy.stripe.com/fZudR85QV3iU7mgeTJeAg02', '_blank', 'noopener,noreferrer');
  };

  const currentQuestionData = quizQuestions[currentQuestion];
  
  // Check if current question is answered (considering optional questions)
  // Question 11 (index 10) is always optional
  const isAnswered = () => {
    if (!currentQuestionData) return false;
    
    // Question 11 (id: 11) is optional
    if (currentQuestionData.id === 11) {
      return true; // Always allow proceeding from Q11
    }
    
    // For all other questions, check if answered
    return answers[currentQuestionData.id] !== undefined && answers[currentQuestionData.id] !== '';
  };
  
  const progress = ((currentQuestion + 1) / quizQuestions.length) * 100;

  // Result Success Page
  if (currentStep === 'result-success') {
    return (
      <>
        <style jsx global>{`
          /* PROMPT A - Visual styling for results page */
          body {
            background: linear-gradient(135deg, #F8ECF6 0%, #ECE6FF 100%);
            min-height: 100vh;
          }
          
          .hh-results-container {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 2rem 1rem;
            flex-direction: column;
          }
          
          .hh-results-card {
            background: #FFFFFF;
            border-radius: 22px;
            padding: 28px;
            box-shadow: 0 10px 28px rgba(0,0,0,0.08);
            max-width: 680px;
            width: 100%;
            text-align: center;
          }
          
          .hh-results-title {
            font-family: 'Gilda Display', serif;
            font-weight: 800;
            font-size: clamp(2.4rem, 5vw, 3.2rem);
            line-height: 1.1;
            margin: 0 0 0.75rem 0;
            background: linear-gradient(90deg, #A855F7, #EC4899);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
          }
          
          .hh-results-subtitle {
            color: #1F2937;
            font-weight: 700;
            font-size: 1.2rem;
            margin: 0 0 1.5rem 0;
          }
          
          .hh-results-banner {
            color: #7c3aed;
            font-weight: 800;
            font-size: 1.25rem;
            margin: 0.5rem 0 1rem 0;
          }
          
          .hh-results-description {
            color: #374151;
            margin: 0.25rem 0 1rem 0;
          }
          
          .hh-results-list {
            list-style: none;
            margin: 0 auto 1.25rem auto;
            padding: 0;
            color: #374151;
          }
          
          .hh-results-list li {
            margin: 0.35rem 0;
          }
          
          .hh-results-callout {
            background: linear-gradient(180deg, rgba(147,51,234,0.06), rgba(236,72,153,0.06));
            border: 1px solid rgba(147,51,234,0.12);
            border-radius: 12px;
            padding: 16px 20px;
            margin: 1rem 0 1.5rem 0;
            color: #374151;
            text-align: left;
            font-size: 1.1em; /* +10% font size */
            font-weight: 600; /* increased global weight */
          }
          
          .hh-results-callout strong {
            color: #374151;
          }
          
          /* Highlight season terms in callout */
          .hh-results-callout .season-highlight {
            font-weight: 700;
            color: #7C3AED;
          }
          
          .hh-download-btn {
            background: linear-gradient(90deg, #EC4899, #A855F7);
            color: #fff !important;
            font-weight: 800;
            border-radius: 12px;
            padding: 14px 18px;
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            box-shadow: 0 10px 22px rgba(168,85,247,0.25);
            text-decoration: none !important;
            border: none;
            cursor: pointer;
            transition: all 0.2s ease;
          }
          
          .hh-download-btn:hover {
            filter: brightness(1.05);
            transform: translateY(-1px);
          }
          
          /* Footer styling */
          .hh-results-footer {
            margin-top: 2rem;
            text-align: center;
            font-size: 12px;
            color: #6B7280;
            letter-spacing: 0.025em;
          }
          
          .hh-results-footer a {
            color: #6B7280;
            text-decoration: none;
          }
          
          .hh-results-footer a:hover {
            text-decoration: underline;
          }
          
          /* Decorative carousel */
          .hh-results-carousel {
            margin-top: 2.5rem;
            margin-bottom: 3rem;
            display: flex;
            justify-content: center;
            overflow: hidden;
            position: relative;
          }
          
          .hh-results-carousel-track {
            display: flex;
            gap: 0.75rem;
            align-items: center;
            animation: hhResultsScroll 30s linear infinite;
            will-change: transform;
          }
          
          .hh-results-carousel img {
            width: 88px;
            height: 88px;
            border-radius: 14px;
            object-fit: cover;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            transition: transform 0.25s ease;
          }
          
          .hh-results-carousel img:hover {
            transform: scale(1.05) translateY(-2px);
          }
          
          @keyframes hhResultsScroll {
            from { transform: translateX(0); }
            to { transform: translateX(-50%); }
          }
          
          @media (max-width: 640px) {
            .hh-results-carousel-track {
              animation-duration: 36s;
            }
            .hh-results-carousel img {
              width: 72px;
              height: 72px;
            }
          }
          
          @media (prefers-reduced-motion: reduce) {
            .hh-results-carousel-track {
              animation: none !important;
            }
            .hh-results-carousel img {
              transition: none;
            }
          }
        `}</style>
        
        <div className="hh-results-container">
          <div className="hh-results-card">
            <h1 className="hh-results-title">
              Congratulations!
            </h1>
            <div className="hh-results-subtitle">
              Your Personalized Hair Harmony Report
            </div>
            <div className="hh-results-banner">
              We've Discovered Your Perfect Color Season!
            </div>
            <p className="hh-results-description">
              Get instant access to your detailed analysis, hair color guide, and beauty insights.
            </p>
            <ul className="hh-results-list">
              <li>✨ Personalized hair color season analysis</li>
              <li>🎨 Complete hair color recommendations</li>
              <li>⚡ Instant digital delivery</li>
            </ul>
            <div className="hh-results-callout">
              <strong>Your Color Season Analysis:</strong><br/>
              You belong to the <span className="season-highlight">{detectedSeason.charAt(0).toUpperCase() + detectedSeason.slice(1)}</span> palette. 
              {analysisResult?.reasoning && (
                <><br/><br/>{analysisResult.reasoning}</>
              )}
              {analysisResult?.confidence && (
                <><br/><br/><strong>Confidence Level:</strong> {analysisResult.confidence}%</>
              )}
            </div>
            <a
              id="hhDownloadBtn"
              className="hh-download-btn"
              href={analysisResult?.pdfUrl || PDF_BY_SEASON[detectedSeason]}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.preventDefault();
                openInNewTab(analysisResult?.pdfUrl || PDF_BY_SEASON[detectedSeason]);
              }}
            >
              Download My Color Guide (PDF)
            </a>
          </div>
          
          {/* Footer */}
          <div className="hh-results-footer">
            Hair Harmony™ | Personalized Color Analysis by Fabio Lima — <a href="https://www.fabiolimahair.com" target="_blank" rel="noopener noreferrer">www.fabiolimahair.com</a>
          </div>
          
          {/* Decorative Carousel */}
          <div className="hh-results-carousel" aria-hidden="true">
            <div className="hh-results-carousel-track">
              <img src="https://storage.tally.so/aeb556ff-b634-455f-bf96-03c536791c1c/Lucid_Origin_Hyperrealistic_beauty_portrait_of_a_woman_with_li_3.jpg" alt="" loading="lazy" />
              <img src="https://storage.tally.so/9688cee2-5bcd-4f48-bc15-4e8f101f3273/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_medium_ol_2.jpg" alt="" loading="lazy" />
              <img src="https://storage.tally.so/22d701b3-5fe1-4602-b3e2-c89d19740477/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_warm_tan__1.jpg" alt="" loading="lazy" />
              <img src="https://storage.tally.so/bc126d72-2d09-47b9-9d8a-fd51cdd81d0d/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_deep_brow_0.jpg" alt="" loading="lazy" />
              {/* Duplicated for seamless loop */}
              <img src="https://storage.tally.so/aeb556ff-b634-455f-bf96-03c536791c1c/Lucid_Origin_Hyperrealistic_beauty_portrait_of_a_woman_with_li_3.jpg" alt="" loading="lazy" />
              <img src="https://storage.tally.so/9688cee2-5bcd-4f48-bc15-4e8f101f3273/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_medium_ol_2.jpg" alt="" loading="lazy" />
              <img src="https://storage.tally.so/22d701b3-5fe1-4602-b3e2-c89d19740477/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_warm_tan__1.jpg" alt="" loading="lazy" />
              <img src="https://storage.tally.so/bc126d72-2d09-47b9-9d8a-fd51cdd81d0d/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_deep_brow_0.jpg" alt="" loading="lazy" />
            </div>
          </div>
        </div>
      </>
    );
  }

  // Result Cancel Page
  if (currentStep === 'result-cancel') {
    return (
      <>
        <style jsx global>{`
          /* Brand tokens (same palette used no quiz) */
          :root {
            --bg1: #F8ECF6;  /* soft pink */
            --bg2: #ECE6FF;  /* lilac */
            --ink: #2A2A2A;
            --body: #4A4A4A;
            --ring: #E6E0FF;
            --g1: #F6A6D6;   /* button gradient start */
            --g2: #B9A7FF;   /* button gradient end */
            --card: #FFFFFF;
            --radius: 18px;
            --shadow: 0 16px 48px rgba(42,42,42,.10);
          }

          /* Background equal to quiz */
          .hh-results-wrap {
            min-height: 100vh;
            background:
              radial-gradient(900px 480px at 12% 10%, #FFF7FC 0%, transparent 60%),
              radial-gradient(900px 480px at 88% 18%, #F2EEFF 0%, transparent 60%),
              linear-gradient(160deg, var(--bg1), var(--bg2));
            display:flex; align-items:center; justify-content:center;
            padding: clamp(40px, 6vw, 80px);
            font-family: 'Montserrat', system-ui, sans-serif;
            color: var(--body);
          }

          .hh-results-card {
            width: min(880px, 94vw);
            background: var(--card);
            border: 1px solid var(--ring);
            border-radius: var(--radius);
            box-shadow: var(--shadow);
            padding: clamp(28px, 5vw, 52px);
            text-align: center;
          }

          .hh-results-title {
            font-family: 'Gilda Display', serif;
            color: var(--ink);
            font-size: clamp(28px, 4.2vw, 42px);
            margin: 10px 0 6px;
          }

          .hh-results-sub {
            font-size: clamp(15px, 2vw, 18px);
            line-height: 1.65;
            margin: 0 0 22px;
          }

          /* Feminine gradient buttons (consistent everywhere) */
          button.hh-btn, a.hh-btn {
            background: linear-gradient(90deg, var(--g1), var(--g2));
            color: #fff;
            font-weight: 800;
            border: none;
            border-radius: 12px;
            padding: 14px 26px;
            box-shadow: 0 10px 28px rgba(185,167,255,.35);
            text-decoration: none;
            display: inline-flex; align-items:center; justify-content:center; gap:10px;
            transition: transform .05s ease, filter .2s ease;
          }
          button.hh-btn:hover, a.hh-btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
        `}</style>
        
        <div className="hh-results-wrap">
          <div className="hh-results-card">
            <h1 className="hh-results-title">
              Payment not completed
            </h1>
            <p className="hh-results-sub">
              You can try again later. Your quiz answers are saved.
            </p>
            <button
              onClick={() => {
                setCurrentStep('landing');
                // Clear URL params
                window.history.replaceState({}, document.title, window.location.pathname);
              }}
              className="hh-btn"
            >
              Return to Home
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </>
    );
  }

  // Landing Page
  if (currentStep === 'landing') {
    return (
      <>
        <style jsx global>{`
          .hh-inline-gallery{
            display:flex; justify-content:center; gap:.75rem; flex-wrap:wrap;
            margin-top:1.25rem; padding-top:.25rem;
            opacity:0; transform: translateY(6px);
            animation: hhFadeIn .6s ease-out .05s forwards;
            overflow:hidden; position:relative;
          }
          .hh-inline-gallery .hh-track{
            display:inline-flex; gap:.75rem; align-items:center; will-change:transform;
            animation: hhScroll 28s linear infinite;
          }
          .hh-inline-gallery:hover .hh-track{ animation-play-state: paused; }
          .hh-inline-gallery img{
            width:90px; height:90px; border-radius:50%;
            object-fit:cover; box-shadow:0 6px 18px rgba(0,0,0,.15);
            transition: transform .25s ease;
          }
          .hh-inline-gallery img:hover{ transform: scale(1.06) translateY(-2px); }
          @keyframes hhFadeIn{ to{ opacity:1; transform:translateY(0); } }
          @keyframes hhScroll{ from{transform:translateX(0)} to{transform:translateX(-50%)} }
          @media (max-width:640px){
            .hh-inline-gallery .hh-track{ animation-duration:36s; }
            .hh-inline-gallery img{ width:68px; height:68px; }
          }
          @media (prefers-reduced-motion: reduce){
            .hh-inline-gallery, .hh-inline-gallery .hh-track{ animation:none !important; opacity:1; transform:none; }
            .hh-inline-gallery img{ transition:none; }
          }
        `}</style>

        <div className="min-h-screen bg-gradient-to-br from-[#F8ECF6] to-[#ECE6FF]">
          <div className="container mx-auto px-4 py-16 text-center">
            <div className="max-w-4xl mx-auto">
              <h1 className="font-serif text-5xl md:text-7xl font-bold text-gray-800 mb-6">
                Hair Harmony
              </h1>
              <p className="font-sans text-xl md:text-2xl text-gray-600 mb-8 leading-relaxed">
                Discover your perfect color palette with AI-powered personal color analysis
              </p>
              <p className="font-sans text-lg text-gray-500 mb-12 max-w-2xl mx-auto">
                Take our comprehensive quiz to unlock your unique color season and receive a personalized guide to the hair colors that will make you shine.
              </p>
              
              <button
                onClick={handleStartQuiz}
                className="btn-primary inline-flex items-center gap-3"
              >
                Start Your Color Journey
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Client-side only carousel */}
              {isClient && (
                <div className="hh-inline-gallery">
                  <div className="hh-track">
                    <img src="https://storage.tally.so/aeb556ff-b634-455f-bf96-03c536791c1c/Lucid_Origin_Hyperrealistic_beauty_portrait_of_a_woman_with_li_3.jpg" alt="" loading="lazy" />
                    <img src="https://storage.tally.so/9688cee2-5bcd-4f48-bc15-4e8f101f3273/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_medium_ol_2.jpg" alt="" loading="lazy" />
                    <img src="https://storage.tally.so/22d701b3-5fe1-4602-b3e2-c89d19740477/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_warm_tan__1.jpg" alt="" loading="lazy" />
                    <img src="https://storage.tally.so/bc126d72-2d09-47b9-9d8a-fd51cdd81d0d/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_deep_brow_0.jpg" alt="" loading="lazy" />
                    {/* Duplicated for seamless loop */}
                    <img src="https://storage.tally.so/aeb556ff-b634-455f-bf96-03c536791c1c/Lucid_Origin_Hyperrealistic_beauty_portrait_of_a_woman_with_li_3.jpg" alt="" loading="lazy" />
                    <img src="https://storage.tally.so/9688cee2-5bcd-4f48-bc15-4e8f101f3273/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_medium_ol_2.jpg" alt="" loading="lazy" />
                    <img src="https://storage.tally.so/22d701b3-5fe1-4602-b3e2-c89d19740477/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_warm_tan__1.jpg" alt="" loading="lazy" />
                    <img src="https://storage.tally.so/bc126d72-2d09-47b9-9d8a-fd51cdd81d0d/Lucid_Origin_Hyperrealistic_portrait_of_a_woman_with_deep_brow_0.jpg" alt="" loading="lazy" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // Quiz Page
  return (
    <>
      <style jsx global>{`
        /* Quiz option images - CORRECTED SIZE TO 220px */
        .quiz-option-image {
          width: 220px !important;
          height: auto !important;
          border-radius: 14px !important;
          box-shadow: 0 4px 12px rgba(0,0,0,0.08) !important;
          margin: 0 auto 20px auto !important;
          object-fit: cover !important;
          display: block !important;
        }
        
        /* Ensure proper spacing and alignment for quiz options with images */
        .quiz-option-label {
          flex-direction: column !important;
          align-items: center !important;
          text-align: center !important;
          gap: 1rem !important;
        }
      `}</style>
      
      <div ref={quizRef} className="min-h-screen bg-gradient-to-br from-[#F8ECF6] to-[#ECE6FF]">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-serif text-3xl md:text-4xl font-bold text-gray-800 mb-4">
            Hair Harmony
          </h1>
          <div className="max-w-md mx-auto">
            <div className="flex justify-between items-center mb-2">
              <span className="font-sans text-sm text-gray-600">
                Question {currentQuestion + 1} of {quizQuestions.length}
              </span>
              <span className="font-sans text-sm text-gray-600">
                {Math.round(progress)}%
              </span>
            </div>
            <div className="w-full bg-white/50 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-[#F6A6D6] to-[#B9A7FF] h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Question Card */}
        <div className="max-w-2xl mx-auto">
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl p-8 mb-8">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-gray-800 mb-2 text-center">
              {currentQuestionData.title}
            </h2>
            
            {/* Optional indicator for Q11 */}
            {currentQuestionData.id === 11 && (
              <p className="text-center text-sm text-gray-500 mb-6 italic">
                (Optional - you can skip this question)
              </p>
            )}

            {currentQuestionData.type === 'single-choice' && currentQuestionData.options && (
              <div className="space-y-4 mt-8">
                {currentQuestionData.options.map((option) => (
                  <label
                    key={option.value}
                    className={`flex flex-col items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-md ${
                      answers[currentQuestionData.id] === option.value
                        ? 'border-[#F6A6D6] bg-gradient-to-r from-[#F6A6D6]/10 to-[#B9A7FF]/10'
                        : 'border-gray-200 hover:border-[#F6A6D6]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestionData.id}`}
                      value={option.value}
                      checked={answers[currentQuestionData.id] === option.value}
                      onChange={(e) => handleAnswer(currentQuestionData.id, e.target.value)}
                      className="w-5 h-5 text-[#F6A6D6] focus:ring-[#F6A6D6]"
                    />
                    {option.image && (
                      <img
                        src={option.image}
                        alt={option.label}
                        className="quiz-option-image"
                        style={{
                          width: '220px',
                          height: 'auto',
                          borderRadius: '14px',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                          marginBottom: '20px',
                          objectFit: 'cover',
                          display: 'block',
                          margin: '0 auto 20px auto'
                        }}
                      />
                    )}
                    <span className="font-sans text-gray-700 font-medium text-center">
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            )}

            {currentQuestionData.type === 'text' && (
              <div className="mt-8">
                <textarea
                  value={answers[currentQuestionData.id] || ''}
                  onChange={(e) => handleAnswer(currentQuestionData.id, e.target.value)}
                  placeholder="Share any additional details that might help us provide better recommendations..."
                  className="w-full p-4 border-2 border-gray-200 rounded-xl font-sans text-gray-700 focus:border-[#F6A6D6] focus:ring-0 focus:outline-none resize-none"
                  rows={4}
                />
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex justify-between items-center">
            <button
              onClick={handlePrevious}
              disabled={currentQuestion === 0}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-sans font-semibold transition-all duration-200 ${
                currentQuestion === 0
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-white text-gray-700 hover:shadow-lg hover:scale-105'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            {currentQuestion === quizQuestions.length - 1 ? (
              <button
                type="button"
                onClick={handleGetResults}
                disabled={isLoading}
                className={`btn-primary inline-flex items-center gap-2 ${
                  isLoading ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                {isLoading ? 'Processing...' : 'Get My Results'}
                {!isLoading && <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <button
                onClick={handleNext}
                disabled={!isAnswered() || isLoading}
                className={`btn-primary inline-flex items-center gap-2 ${
                  !isAnswered() || isLoading
                    ? 'opacity-50 cursor-not-allowed'
                    : ''
                }`}
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}