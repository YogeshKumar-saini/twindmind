'use client';

import { useRef, useEffect, useState, useCallback } from 'react';

const CHUNK_INTERVAL_MS = 30_000; // 30 seconds

/**
 * TranscriptPanel
 * Handles mic recording via MediaRecorder, sends chunks to /api/transcribe,
 * and displays the rolling transcript.
 */
export function TranscriptPanel({ apiKey, settings, onTranscriptUpdate, transcript, onRecordingChange }) {
  const [isRecording, setIsRecording] = useState(false);
  const [countdown, setCountdown] = useState(CHUNK_INTERVAL_MS / 1000);
  const [processingChunk, setProcessingChunk] = useState(false);
  const [error, setError] = useState(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunkTimerRef = useRef(null);
  const countdownTimerRef = useRef(null);
  const scrollRef = useRef(null);

  // Auto-scroll to bottom when transcript grows
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  const sendAudioData = useCallback(async (audioData) => {
    if (!audioData || audioData.size === 0) return;
    setProcessingChunk(true);
    try {
      const form = new FormData();
      form.append('audio', audioData, 'chunk.webm');
      form.append('apiKey', apiKey);
      form.append('model', settings?.transcriptionModel || 'whisper-large-v3');

      const res = await fetch('/api/transcribe', { method: 'POST', body: form });
      const data = await res.json();
      if (data.text) {
        onTranscriptUpdate(data.text);
      } else if (data.error) {
        setError(data.error);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setProcessingChunk(false);
    }
  }, [apiKey, settings, onTranscriptUpdate]);

  const startNewRecorder = useCallback(() => {
    if (!streamRef.current) return;
    
    const mediaRecorder = new MediaRecorder(streamRef.current, { mimeType: 'audio/webm' });
    mediaRecorderRef.current = mediaRecorder;
    
    // Once the recorder stops (every 30s), we send its full blob
    let localChunks = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) localChunks.push(e.data);
    };
    
    mediaRecorder.onstop = () => {
      const fullBlob = new Blob(localChunks, { type: 'audio/webm' });
      sendAudioData(fullBlob);
    };

    mediaRecorder.start();
  }, [sendAudioData]);

  const cycleRecorder = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop(); // Triggers onstop which sends the payload
    }
    startNewRecorder();
  }, [startNewRecorder]);

  const startRecording = useCallback(async () => {
    if (!apiKey) {
      setError('Please set your Groq API key in Settings first.');
      return;
    }
    setError(null);

    try {
      if (!streamRef.current) {
        streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      
      startNewRecorder();
      setIsRecording(true);
      onRecordingChange?.(true);

      const interval = parseInt(settings?.refreshInterval) * 1000 || CHUNK_INTERVAL_MS;

      // Countdown display
      setCountdown(interval / 1000);
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = setInterval(() => {
        setCountdown((c) => (c <= 1 ? interval / 1000 : c - 1));
      }, 1000);

      // Cycle timer - Restarts recorder every 30s
      clearInterval(chunkTimerRef.current);
      chunkTimerRef.current = setInterval(() => {
        cycleRecorder();
        setCountdown(interval / 1000);
      }, interval);
    } catch (e) {
      setError(`Mic access denied: ${e.message}`);
    }
  }, [apiKey, settings, startNewRecorder, cycleRecorder, onRecordingChange]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop(); // Send final chunk
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    
    clearInterval(chunkTimerRef.current);
    clearInterval(countdownTimerRef.current);
    setIsRecording(false);
    onRecordingChange?.(false);
    setCountdown(0);
  }, [onRecordingChange]);

  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(chunkTimerRef.current);
      clearInterval(countdownTimerRef.current);
      if (mediaRecorderRef.current?.state !== 'inactive') {
         mediaRecorderRef.current?.stop();
      }
      if (streamRef.current) {
         streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const chunks = transcript
    .split('|||')
    .filter(Boolean)
    .map((c) => {
      const [meta, ...textParts] = c.split('::');
      return { time: meta, text: textParts.join('::') };
    });

  return (
    <>
      <div className="mic-section">
        <button
          id="mic-toggle-btn"
          className={`mic-btn ${isRecording ? 'recording' : 'idle'}`}
          onClick={toggleRecording}
          aria-pressed={isRecording}
        >
          <span className="mic-dot" />
          {isRecording ? 'Stop Recording' : 'Start Recording'}
        </button>

        {error && (
          <p style={{ marginTop: 8, fontSize: 11, color: 'var(--type-factcheck)', textAlign: 'center' }}>
            {error}
          </p>
        )}

        <div className="mic-status">
          {isRecording && !processingChunk
            ? 'Recording… capturing every 30s'
            : processingChunk
            ? 'Transcribing…'
            : 'Click to start recording'}
        </div>

        {isRecording && countdown > 0 && (
          <div className="next-refresh">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
              <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.3"/>
              <path d="M6 3.5V6l1.5 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
            </svg>
            Next chunk in {countdown}s
          </div>
        )}
      </div>

      <div className="col-body" ref={scrollRef}>
        {chunks.length === 0 ? (
          <div className="transcript-empty">
            <div className="transcript-empty-icon">🎙️</div>
            <span>Start recording — transcript will appear here in chunks every 30s</span>
          </div>
        ) : (
          <div className="transcript-chunks">
            {chunks.map((chunk, i) => (
              <div key={i} className="transcript-chunk">
                <div className="transcript-chunk-time">{chunk.time}</div>
                {chunk.text}
              </div>
            ))}
            {processingChunk && (
              <div className="transcript-chunk processing">Transcribing audio…</div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
