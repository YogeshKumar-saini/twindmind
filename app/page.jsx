'use client';

import { useState, useCallback, useEffect } from 'react';
import { TranscriptPanel } from './components/TranscriptPanel';
import { SuggestionsPanel } from './components/SuggestionsPanel';
import { ChatPanel } from './components/ChatPanel';
import { SettingsModal } from './components/SettingsModal';
import { DEFAULT_SETTINGS } from '../lib/defaults';

/**
 * Build the full transcript string from an array of chunks.
 * Each chunk is stored as "HH:MM::text|||" so it can be split and displayed.
 */
function buildTranscriptString(chunks) {
  return chunks.map((c) => `${c.time}::${c.text}`).join('|||');
}

/**
 * Export session data as a JSON file download.
 */
function exportSession(transcriptChunks, suggestionBatches, chatMessages) {
  const data = {
    exportedAt: new Date().toISOString(),
    transcript: transcriptChunks.map((c) => ({ timestamp: c.time, text: c.text })),
    suggestionBatches: suggestionBatches.map((b) => ({
      timestamp: b.timestamp,
      suggestions: b.suggestions,
    })),
    chatHistory: chatMessages.map((m) => ({
      role: m.role,
      content: m.content,
      timestamp: m.time,
      fromSuggestion: m.isSuggestion || false,
    })),
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `twindmind-session-${new Date().toISOString().slice(0,19).replace(/:/g,'-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Home() {
  // --- Session state ---
  const [apiKey, setApiKey] = useState('');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [transcriptChunks, setTranscriptChunks] = useState([]);
  const [suggestionBatches, setSuggestionBatches] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [pendingSuggestion, setPendingSuggestion] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [toast, setToast] = useState(null);
  const [theme, setTheme] = useState('dark');

  // Load API key and theme on mount
  useEffect(() => {
    const storedKey = sessionStorage.getItem('twindmind_api_key');
    if (storedKey) setApiKey(storedKey);
    else setSettingsOpen(true); // Open settings on first load if no key

    const storedTheme = localStorage.getItem('twindmind_theme') || 'dark';
    setTheme(storedTheme);
    document.documentElement.setAttribute('data-theme', storedTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('twindmind_theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return next;
    });
  }, []);

  // Persist API key to sessionStorage
  const handleApiKeyChange = useCallback((key) => {
    setApiKey(key);
    if (key) sessionStorage.setItem('twindmind_api_key', key);
    else sessionStorage.removeItem('twindmind_api_key');
  }, []);

  // Called by TranscriptPanel when a new audio chunk is transcribed
  const handleTranscriptUpdate = useCallback((text) => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setTranscriptChunks((prev) => [...prev, { time, text }]);
  }, []);

  // Full transcript string (for context passing to suggestions/chat)
  const fullTranscript = transcriptChunks.map((c) => `[${c.time}] ${c.text}`).join('\n\n');

  // Transcript display string (for TranscriptPanel display format)
  const transcriptDisplay = buildTranscriptString(transcriptChunks);

  // Called when a suggestion card is clicked
  const handleSuggestionSelect = useCallback((suggestion) => {
    setPendingSuggestion(suggestion);
  }, []);

  const handleSuggestionConsumed = useCallback(() => {
    setPendingSuggestion(null);
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const handleExport = () => {
    exportSession(transcriptChunks, suggestionBatches, chatMessages);
    showToast('Session exported!');
  };

  const hasApiKey = apiKey.trim().length > 0;

  return (
    <div className="app">
      {/* ── Top Bar ── */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="logo">
            <div className="logo-icon" aria-hidden="true">🧠</div>
            TwinMind
          </div>
          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Live Meeting Copilot</span>
        </div>
        <div className="topbar-actions">
          <button
            className="btn btn-ghost"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
          <button
            id="export-btn"
            className="btn btn-ghost"
            onClick={handleExport}
            disabled={transcriptChunks.length === 0}
            title="Export session as JSON"
            suppressHydrationWarning
          >
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <path d="M6.5 1v7M4 6l2.5 2.5L9 6M2 10h9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Export
          </button>
          <button
            id="settings-btn"
            className={`btn ${hasApiKey ? 'btn-ghost' : 'btn-primary'}`}
            onClick={() => setSettingsOpen(true)}
          >
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <circle cx="6.5" cy="6.5" r="2" stroke="currentColor" strokeWidth="1.3"/>
              <path d="M6.5 1v1.5M6.5 10.5V12M1 6.5h1.5M10.5 6.5H12M2.65 2.65l1.06 1.06M9.29 9.29l1.06 1.06M2.65 10.35l1.06-1.06M9.29 3.71l1.06-1.06" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
            </svg>
            {hasApiKey ? 'Settings' : 'Add API Key'}
          </button>
        </div>
      </header>

      {/* ── 3-Column Layout ── */}
      <main className="columns">
        {/* Column 1: Mic + Transcript */}
        <section className="column" aria-label="Transcript">
          <div className="col-header">
            <div className="col-title">
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                <rect x="3.5" y="1" width="4" height="6" rx="2" stroke="currentColor" strokeWidth="1.3"/>
                <path d="M1.5 6A4 4 0 0 0 9.5 6M5.5 10V8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
              </svg>
              Mic &amp; Transcript
              <span className="col-badge">
                {isRecording ? 'LIVE' : transcriptChunks.length > 0 ? `${transcriptChunks.length} chunks` : 'IDLE'}
              </span>
            </div>
          </div>
          <TranscriptPanel
            apiKey={apiKey}
            settings={settings}
            transcript={transcriptDisplay}
            onTranscriptUpdate={handleTranscriptUpdate}
            onRecordingChange={setIsRecording}
          />
        </section>

        {/* Column 2: Live Suggestions */}
        <section className="column" aria-label="Live Suggestions">
          <SuggestionsPanel
            transcript={fullTranscript}
            apiKey={apiKey}
            settings={settings}
            isRecording={isRecording}
            onSuggestionSelect={handleSuggestionSelect}
            batches={suggestionBatches}
            onBatchesUpdate={setSuggestionBatches}
            chatMessages={chatMessages}
          />
        </section>

        {/* Column 3: Chat */}
        <section className="column" aria-label="Chat">
          <ChatPanel
            apiKey={apiKey}
            settings={settings}
            transcript={fullTranscript}
            pendingSuggestion={pendingSuggestion}
            onSuggestionConsumed={handleSuggestionConsumed}
            onMessagesChange={setChatMessages}
          />
        </section>
      </main>

      {/* ── Settings Modal ── */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        onApiKeyChange={handleApiKeyChange}
        settings={settings}
        onSave={setSettings}
      />

      {/* ── Toast ── */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
