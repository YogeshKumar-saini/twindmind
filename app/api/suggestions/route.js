import { NextResponse } from 'next/server';
import { DEFAULT_SUGGESTION_PROMPT } from '../../../lib/defaults';


/**
 * POST /api/suggestions
 * Body: { transcript, apiKey, settings?: { prompt, model, contextChars } }
 * Returns { suggestions: [{ type, title, preview }] }
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { transcript, chatHistory, apiKey, settings = {} } = body;

    if (!transcript || !apiKey) {
      return NextResponse.json({ error: 'Missing transcript or apiKey' }, { status: 400 });
    }

    const model = settings.model || 'openai/gpt-oss-120b';
    const contextChars = parseInt(settings.suggestionContextChars) || 4000;
    const systemPrompt = settings.suggestionPrompt || DEFAULT_SUGGESTION_PROMPT;
    const previousTitles = (settings.previousTitles || []).join('; ') || 'none';

    // Take the most recent N characters of transcript for context
    const recentTranscript = transcript.slice(-contextChars);

    const chatContextBlock = chatHistory && chatHistory.trim().length > 0
      ? `\n\n=== RECENT USER CHAT BEHAVIOR ===\nThe user has been discussing the following in the chat panel:\n${chatHistory}\n(Tailor your suggestions heavily to align with these interests if relevant).`
      : '';

    const systemPromptWithChat = `${systemPrompt}${chatContextBlock}`;

    const userMessage = `Previous suggestion titles to avoid repeating: ${previousTitles}

Recent transcript:
"""
${recentTranscript}
"""

Generate the 3 suggestions now.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPromptWithChat },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.7,
        max_tokens: 800,
        stream: false,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json({ error: `Groq error: ${err}` }, { status: response.status });
    }

    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content || '{}';

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Attempt to extract JSON if model leaked extra text
      const match = raw.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : { suggestions: [] };
    }

    const suggestions = (parsed.suggestions || []).slice(0, 3).map((s) => ({
      type: s.type || 'talking_point',
      title: s.title || '',
      preview: s.preview || '',
    }));

    return NextResponse.json({ suggestions });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
