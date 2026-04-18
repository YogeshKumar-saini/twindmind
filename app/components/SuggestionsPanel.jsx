'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { SuggestionCard } from './SuggestionCard';

const REFRESH_INTERVAL_MS = 30_000;

/**
 * SuggestionsPanel
 * Polls for suggestions every ~30s while recording is active.
 * Shows batches newest-first. Each batch has 3 cards.
 */
export function SuggestionsPanel({
  transcript,
  apiKey,
  settings,
  isRecording,
  onSuggestionSelect,
  batches,
  onBatchesUpdate,
  chatMessages = [],
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const autoTimerRef = useRef(null);
  const lastTranscriptRef = useRef('');

  const allPreviousTitles = batches.flatMap((b) => b.suggestions.map((s) => s.title));

  const fetchSuggestions = useCallback(async () => {
    if (!apiKey || !transcript || transcript.trim().length < 50) return;
    if (transcript === lastTranscriptRef.current) return; // No new transcript

    setIsLoading(true);
    setError(null);
    lastTranscriptRef.current = transcript;

    try {
      // Extract the last few meaningful chat exchanges to provide behavioral context
      const chatHistory = chatMessages
        .slice(-6)
        .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
        .join('\n');

      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript,
          chatHistory,
          apiKey,
          settings: {
            ...settings,
            previousTitles: allPreviousTitles.slice(-15), // last 5 batches worth
          },
        }),
      });

      const data = await res.json();
      if (data.error) {
        setError(data.error);
        return;
      }

      if (data.suggestions?.length > 0) {
        onBatchesUpdate((prev) => [
          {
            id: Date.now(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            suggestions: data.suggestions,
          },
          ...prev,
        ]);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  }, [apiKey, transcript, settings, allPreviousTitles, chatMessages, onBatchesUpdate]);

  // Auto-refresh timer — starts when recording, stops otherwise
  useEffect(() => {
    if (isRecording) {
      const interval = parseInt(settings?.refreshInterval) * 1000 || REFRESH_INTERVAL_MS;
      autoTimerRef.current = setInterval(fetchSuggestions, interval);
    } else {
      clearInterval(autoTimerRef.current);
    }
    return () => clearInterval(autoTimerRef.current);
  }, [isRecording, fetchSuggestions, settings]);

  const batchCount = batches.length;

  return (
    <>
      <div className="col-header">
        <div className="col-title">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 1L7.5 4.5H11L8.5 6.5L9.5 10L6 8L2.5 10L3.5 6.5L1 4.5H4.5L6 1Z" fill="currentColor"/>
          </svg>
          Live Suggestions
          <span className="col-badge">{batchCount} {batchCount === 1 ? 'batch' : 'batches'}</span>
        </div>
        <div className="suggestions-toolbar">
          {isRecording && (
            <span className="auto-badge">auto ⟳ 30s</span>
          )}
          <button
            id="refresh-suggestions-btn"
            className={`refresh-btn ${isLoading ? 'spinning' : ''}`}
            onClick={fetchSuggestions}
            disabled={isLoading || !apiKey}
            title="Refresh suggestions"
            suppressHydrationWarning
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M10 6A4 4 0 1 1 6 2M6 2L9 0M6 2L9 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <div className="col-body">
        {error && (
          <p style={{ fontSize: 12, color: 'var(--type-factcheck)', marginBottom: 12, padding: '8px 12px', background: 'rgba(248,113,113,0.08)', borderRadius: 8, border: '1px solid rgba(248,113,113,0.2)' }}>
            {error}
          </p>
        )}

        {isLoading && batches.length === 0 ? (
          <div className="suggestions-body">
            <div className="suggestion-batch">
              <div className="batch-label">Generating…</div>
              {[0,1,2].map((i) => <SuggestionCard key={i} isLoading />)}
            </div>
          </div>
        ) : batches.length === 0 ? (
          <div className="suggestions-empty">
            <div className="suggestions-empty-icon">🧠</div>
            <span>Start recording and suggestions will appear automatically every 30 seconds, or tap Refresh manually.</span>
          </div>
        ) : (
          <div className="suggestions-body">
            {isLoading && (
              <div className="suggestion-batch">
                <div className="batch-label">Generating…</div>
                {[0,1,2].map((i) => <SuggestionCard key={i} isLoading />)}
              </div>
            )}
            {batches.map((batch, bi) => (
              <div key={batch.id} className="suggestion-batch">
                <div className="batch-label">
                  {bi === 0 && !isLoading ? '⚡ Latest' : batch.timestamp}
                </div>
                {batch.suggestions.map((s, si) => (
                  <SuggestionCard
                    key={si}
                    suggestion={s}
                    onSelect={onSuggestionSelect}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
