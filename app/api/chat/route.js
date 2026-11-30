import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { question, logs, lang } = await request.json();

    if (!question || typeof question !== 'string' || !question.trim()) {
      return NextResponse.json({ error: 'Question is required.' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Gemini API key is not configured.' }, { status: 500 });
    }

    const selectedLang = lang || 'si';
    const todayColombo = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    // Format logs context to make it readable for the AI
    const formattedLogs = (logs || []).slice(0, 50).map(log => ({
      animal_type: log.animal_type,
      tag_id: log.tag_id || undefined,
      owner: log.recorded_by || log.owner || undefined,
      dosage: log.dosage,
      treatment_start: log.treatment_start_date,
      treatment_end: log.treatment_end_date,
      drug: log.antibiotics_master?.drug_name_en,
      withdrawal_meat_days: log.antibiotics_master?.withdrawal_days_meat,
      withdrawal_milk_days: log.antibiotics_master?.withdrawal_days_milk,
      withdrawal_eggs_days: log.antibiotics_master?.withdrawal_days_eggs,
    }));

    const systemPrompt = `You are AgriShield, an AI Veterinary & AMR (Antimicrobial Resistance) Stewardship Advisor.
The user is a livestock farmer. Here are the active treatment logs of their farm:
${JSON.stringify(formattedLogs, null, 2)}

Provide a helpful, practical response to their question: "${question.trim()}".
If the question is related to safety, milk, meat, or egg harvesting, calculate and verify the safety of their products using the provided withdrawal days relative to today's date (today's date is: ${todayColombo}).

Language Rules:
${selectedLang === 'si' 
  ? 'Provide the response ONLY in a clear, friendly, and practical advice in Sinhala (සිංහල). Do NOT translate it or include English text.'
  : 'Provide the response ONLY in professional, clear, and direct English. Do NOT translate it or include Sinhala text.'
}

General Rules:
1. Be highly professional, realistic, and emphasize preventing drug residues and food contamination.
2. Keep the answer concise (2-3 paragraphs maximum). Do not use markdown headers (# or ##), but you can use bullet points or bold text.`;

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: systemPrompt
                }
              ]
            }
          ]
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: `Gemini API error: ${errText}` }, { status: response.status });
    }

    const resData = await response.json();
    const replyText = resData.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';

    return NextResponse.json({ reply: replyText });
  } catch (error) {
    console.error('Error in chat API:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
