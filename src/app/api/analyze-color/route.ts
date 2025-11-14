import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const { answers } = await request.json();

    if (!answers || typeof answers !== 'object') {
      return NextResponse.json({ error: 'Invalid answers provided' }, { status: 400 });
    }

    // Prepare the prompt for OpenAI
    const prompt = `
You are a professional color analyst. Based on the following quiz answers, determine the person's color season (Spring, Summer, Autumn, or Winter) and provide the analysis.

Quiz Answers:
1. Skin tone: ${answers[1] || 'Not answered'}
2. Hair color: ${answers[2] || 'Not answered'}
3. Eye color: ${answers[3] || 'Not answered'}
4. Sun reaction: ${answers[4] || 'Not answered'}
5. Vein color: ${answers[5] || 'Not answered'}
6. Clothing colors that look best: ${answers[6] || 'Not answered'}
7. Jewelry preference: ${answers[7] || 'Not answered'}
8. Color change preference: ${answers[8] || 'Not answered'}
9. Color family curiosity: ${answers[9] || 'Not answered'}
10. Season preference: ${answers[10] || 'Not answered'}
11. Additional notes: ${answers[11] || 'None'}

Please analyze these answers and return ONLY a JSON object with this exact format:
{
  "season": "spring" | "summer" | "autumn" | "winter",
  "confidence": number (0-100),
  "reasoning": "Brief explanation of why this season fits best",
  "pdfUrl": "corresponding PDF URL"
}

Color Season Guidelines:
- Spring: Warm undertones, light-medium skin, often blonde/light brown hair, clear bright colors
- Summer: Cool undertones, light-medium skin, often ash blonde/light brown hair, soft muted colors  
- Autumn: Warm undertones, medium-deep skin, often brown/red hair, rich warm colors
- Winter: Cool undertones, light or deep skin with high contrast, often dark hair, bold cool colors

PDF URLs:
- Spring: "https://drive.google.com/file/d/1pWvcD-rMgWPSwFZVel3CUJCZx5rF3AZ_/view?usp=sharing"
- Summer: "https://drive.google.com/file/d/1QVXHuP4cWhBqWPv_LthyksIT0Ql-n9XB/view?usp=sharing"  
- Autumn: "https://drive.google.com/file/d/1MFJ34KIvvSQJneooc_Goyjqe_yYtyj-7/view?usp=sharing"
- Winter: "https://drive.google.com/file/d/1sO2MifVy1hkUfJT-vt4DrSsd-LcH32rS/view?usp=sharing"
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional color analyst. Respond only with valid JSON."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 500,
    });

    const responseText = completion.choices[0]?.message?.content?.trim();
    
    if (!responseText) {
      throw new Error('No response from OpenAI');
    }

    // Parse the JSON response
    let analysis;
    try {
      analysis = JSON.parse(responseText);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', responseText);
      // Fallback to local analysis
      const fallbackSeason = analyzeFallback(answers);
      analysis = {
        season: fallbackSeason,
        confidence: 75,
        reasoning: "Analysis completed using fallback method",
        pdfUrl: getPdfUrl(fallbackSeason)
      };
    }

    // Validate the response structure
    if (!analysis.season || !['spring', 'summer', 'autumn', 'winter'].includes(analysis.season)) {
      throw new Error('Invalid season in response');
    }

    // Ensure PDF URL is set
    if (!analysis.pdfUrl) {
      analysis.pdfUrl = getPdfUrl(analysis.season);
    }

    return NextResponse.json(analysis);

  } catch (error) {
    console.error('Error in color analysis:', error);
    
    // Fallback analysis
    const answers = await request.json().then(data => data.answers).catch(() => ({}));
    const fallbackSeason = analyzeFallback(answers);
    
    return NextResponse.json({
      season: fallbackSeason,
      confidence: 70,
      reasoning: "Analysis completed using backup method due to technical issues",
      pdfUrl: getPdfUrl(fallbackSeason)
    });
  }
}

// Fallback analysis function (simplified version of existing logic)
function analyzeFallback(answers: any): string {
  let springScore = 0;
  let summerScore = 0;
  let autumnScore = 0;
  let winterScore = 0;

  // Basic scoring logic
  const skinTone = answers[1];
  if (skinTone === 'fair-pink') springScore += 3;
  if (skinTone === 'light-neutral') summerScore += 3;
  if (skinTone === 'warm-tan') autumnScore += 3;
  if (skinTone === 'deep-brown') winterScore += 3;

  const hairColor = answers[2];
  if (hairColor === 'blonde') springScore += 3;
  if (hairColor === 'light-brown') summerScore += 2;
  if (hairColor === 'dark-brown') autumnScore += 2;
  if (hairColor === 'black') winterScore += 3;
  if (hairColor === 'red') autumnScore += 3;

  const clothingColors = answers[6];
  if (clothingColors === 'warm-tones') autumnScore += 3;
  if (clothingColors === 'cool-tones') winterScore += 2;
  if (clothingColors === 'soft-pastels') summerScore += 2;
  if (clothingColors === 'bright-vivid') springScore += 2;

  const scores = { spring: springScore, summer: summerScore, autumn: autumnScore, winter: winterScore };
  const maxScore = Math.max(...Object.values(scores));
  const winner = Object.entries(scores).find(([_, score]) => score === maxScore)?.[0];
  
  return winner || 'spring';
}

function getPdfUrl(season: string): string {
  const pdfMap: Record<string, string> = {
    spring: "https://drive.google.com/file/d/1pWvcD-rMgWPSwFZVel3CUJCZx5rF3AZ_/view?usp=sharing",
    summer: "https://drive.google.com/file/d/1QVXHuP4cWhBqWPv_LthyksIT0Ql-n9XB/view?usp=sharing",
    autumn: "https://drive.google.com/file/d/1MFJ34KIvvSQJneooc_Goyjqe_yYtyj-7/view?usp=sharing",
    winter: "https://drive.google.com/file/d/1sO2MifVy1hkUfJT-vt4DrSsd-LcH32rS/view?usp=sharing"
  };
  
  return pdfMap[season] || pdfMap.spring;
}