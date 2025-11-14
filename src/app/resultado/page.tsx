'use client';

import { useEffect, useState } from 'react';
import { CheckCircle, Download, FileText } from 'lucide-react';

export default function ResultadoPage() {
  const [season, setSeason] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);

    try {
      const urlParams = new URLSearchParams(window.location.search);

      // 1º: parâmetro da URL (?season=summer)
      // 2º: valor salvo pelo quiz (hh_result)
      // 3º: hhSeason (versões antigas, se existir)
      let detectedSeason =
        urlParams.get('season') ||
        localStorage.getItem('hh_result') ||
        localStorage.getItem('hhSeason') ||
        '';

      if (!detectedSeason) {
        console.log('Nenhuma estação encontrada no localStorage/URL.');
        setSeason('');
        setIsLoading(false);
        return;
      }

      setSeason(detectedSeason.toLowerCase());
    } catch (error) {
      console.log('Erro ao detectar estação:', error);
      setSeason('');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleDownload = () => {
    try {
      // Mapear PDFs do Google Drive
      const driveLinks = {
        spring: "https://drive.google.com/file/d/1pWvcD-rMgWPSwFZVel3CUJCZx5rF3AZ_/view?usp=sharing",
        summer: "https://drive.google.com/file/d/1QVXHuP4cWhBqWPv_LthyksIT0Ql-n9XB/view?usp=sharing",
        autumn: "https://drive.google.com/file/d/1MFJ34KIvvSQJneooc_Goyjqe_yYtyj-7/view?usp=sharing",
        winter: "https://drive.google.com/file/d/1sO2MifVy1hkUfJT-vt4DrSsd-LcH32rS/view?usp=sharing",
      };

      const key = season as keyof typeof driveLinks;
      const pdfUrl = driveLinks[key];

      if (!pdfUrl) {
        alert('Não foi possível identificar sua estação. Tente refazer o quiz e o pagamento.');
        return;
      }
      
      // Converter para preview URL
      const fileId = pdfUrl.match(/\/d\/([^/]+)/)?.[1];
      const previewUrl = fileId ? `https://drive.google.com/file/d/${fileId}/preview` : pdfUrl;
      
      // Abrir em nova aba
      const newWindow = window.open(previewUrl, '_blank', 'noopener,noreferrer');
      if (!newWindow || newWindow.closed) {
        // Fallback se popup blocker ativo
        window.location.href = previewUrl;
      }
    } catch (error) {
      console.error('Erro no download:', error);
      alert('Erro ao abrir o PDF. Tente novamente.');
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando seus resultados...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">
            Pagamento Confirmado!
          </h1>
          <p className="text-gray-600">
            Sua análise de cor foi concluída com sucesso.
          </p>
        </div>

        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-center mb-2">
            <FileText className="w-5 h-5 text-purple-600 mr-2" />
            <p className="text-sm text-gray-700">
              Sua estação detectada:
            </p>
          </div>
          <p className="font-semibold text-lg capitalize text-purple-600">
            {season || 'Estação ainda não definida'}
          </p>
        </div>

        <button
          onClick={handleDownload}
          className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold py-3 px-6 rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all duration-300 transform hover:scale-105 shadow-lg flex items-center justify-center gap-2"
        >
          <Download className="w-5 h-5" />
          Download My Color Guide (PDF)
        </button>

        <p className="text-xs text-gray-400 mt-4">
          Seu guia personalizado está pronto para download
        </p>

        {/* Debug info - remover em produção */}
        <div className="mt-6 p-3 bg-gray-100 rounded text-xs text-gray-500">
          <p>Debug: Página carregada ✓</p>
          <p>Estação: {season}</p>
          <p>URL: {typeof window !== 'undefined' ? window.location.href : 'N/A'}</p>
        </div>
      </div>
    </div>
  );
}