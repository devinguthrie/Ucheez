import promptData from '../data/cheezNamePrompt.json';

const API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

/**
 * Fetches a fun AI-generated name for a grilled cheese combo from Gemini Flash.
 * Throws on any error — callers should catch and handle gracefully.
 */
export async function fetchCheezName(
  bread: string,
  cheese: string,
  meat: string,
  extra: string,
  signal: AbortSignal,
): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GeminiApiKey;
  if (!apiKey) throw new Error('Gemini API key not configured');

  const text = promptData.template
    .replace('{bread}', bread)
    .replace('{cheese}', cheese)
    .replace('{meat}', meat)
    .replace('{extra}', extra);

  console.debug('[GeminiService] ingredients:', { bread, cheese, meat, extra });
  console.debug('[GeminiService] prompt:', text);

  const res = await fetch(`${API_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text }] }],
      generationConfig: { maxOutputTokens: 24, temperature: 1.2 },
    }),
    signal,
  });

  if (!res.ok) {
    console.warn('[GeminiService] HTTP error:', res.status, await res.text());
    throw new Error(`Gemini error ${res.status}`);
  }

  const data = (await res.json()) as GeminiResponse;
  const name = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  console.debug('[GeminiService] response name:', name ?? '(empty)');
  if (!name) throw new Error('Empty Gemini response');
  return name;
}
