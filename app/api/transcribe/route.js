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
    groqForm.append('temperature', '0.0'); // helps reduce hallucination
    groqForm.append('prompt', 'Professional meeting transcript. No filler, silence, or subtitles tags.');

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
    let text = data.text?.trim() || '';

    // Filter out common Whisper hallucinations generated on background noise / silence
    const tl = text.toLowerCase();
    const hallucinations = [
      "thank you.", "thank you", "thank you. you", "thanks for watching.", 
      "thanks for watching", "please subscribe", "subscribe", 
      "subtitles by amara.org", "you", ".", "bye."
    ];
    
    if (
      hallucinations.includes(tl) || 
      tl.includes("amara.org") || 
      (tl.includes("thank you") && text.length < 18)
    ) {
      text = '';
    }

    return NextResponse.json({ text });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
