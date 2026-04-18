import { DEFAULT_CLICK_PROMPT, DEFAULT_CHAT_PROMPT } from '../../../lib/defaults';


/**
 * POST /api/chat
 * Body: { messages, transcript, apiKey, settings?, suggestionContext? }
 * Streams SSE tokens back for low-latency first token.
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { messages, transcript, apiKey, settings = {}, suggestionContext } = body;

    if (!messages || !apiKey) {
      return new Response(JSON.stringify({ error: 'Missing messages or apiKey' }), { status: 400 });
    }

    const model = settings.model || 'openai/gpt-oss-120b';
    const contextChars = parseInt(settings.chatContextChars) || 32000;
    const isSuggestionClick = !!suggestionContext;

    // Choose system prompt based on whether a suggestion was clicked or user typed
    const baseSystemPrompt = isSuggestionClick
      ? (settings.clickPrompt || DEFAULT_CLICK_PROMPT)
      : (settings.chatPrompt || DEFAULT_CHAT_PROMPT);

    // Attach full transcript for context (trimmed to contextChars)
    const recentTranscript = transcript ? transcript.slice(-contextChars) : '';
    const systemContent = recentTranscript
      ? `${baseSystemPrompt}\n\nFull conversation transcript:\n"""\n${recentTranscript}\n"""`
      : baseSystemPrompt;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemContent },
          ...messages,
        ],
        temperature: 0.6,
        max_tokens: 1200,
        stream: true,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return new Response(JSON.stringify({ error: `Groq error: ${err}` }), { status: response.status });
    }

    // Forward the SSE stream directly to the client
    return new Response(response.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
