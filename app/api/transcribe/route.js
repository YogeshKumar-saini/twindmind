import { NextResponse } from 'next/server';

/**
 * POST /api/transcribe
 * Body: FormData { audio: Blob, apiKey: string }
 * Proxies audio to Groq Whisper and returns { text }
 */
export async function POST(request) {
  try {
    const formData = await request.formData();
    const audio = formData.get('audio');
    const apiKey = formData.get('apiKey');
    const model = formData.get('model') || 'whisper-large-v3';

    if (!audio || !apiKey) {
      return NextResponse.json({ error: 'Missing audio or apiKey' }, { status: 400 });
    }

    const groqForm = new FormData();
    groqForm.append('file', audio, 'audio.webm');
    groqForm.append('model', model);
    groqForm.append('response_format', 'json');
    groqForm.append('language', 'en');

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: groqForm,
    });

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json({ error: `Groq error: ${err}` }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json({ text: data.text?.trim() || '' });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
