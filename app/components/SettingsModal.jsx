'use client';

import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../../lib/defaults';

export { DEFAULT_SETTINGS };


/**
 * SettingsModal
 * Editable settings for API key, model, prompts, and context windows.
 * All values live in parent state (passed down via settings/onSave).
 */
export function SettingsModal({ isOpen, onClose, apiKey, onApiKeyChange, settings, onSave }) {
  const [localApiKey, setLocalApiKey] = useState(apiKey);
  const [localSettings, setLocalSettings] = useState({ ...DEFAULT_SETTINGS, ...settings });

  if (!isOpen) return null;

  const handleSave = () => {
    onApiKeyChange(localApiKey.trim());
    onSave(localSettings);
    onClose();
  };

  const handleReset = () => {
    setLocalSettings({ ...DEFAULT_SETTINGS });
  };

  const set = (key, value) => setLocalSettings((prev) => ({ ...prev, [key]: value }));

  const apiStatus = localApiKey.startsWith('gsk_')
    ? 'ok'
    : localApiKey.length > 0
    ? 'bad'
    : 'none';

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Settings">
        <div className="modal-header">
          <div className="modal-title">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.4"/>
              <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
            Settings
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close settings">✕</button>
        </div>

        <div className="modal-body">
          {/* API Key */}
          <div className="settings-section">
            <div className="settings-section-title">Authentication</div>
            <div className="field">
              <label className="field-label" htmlFor="api-key-input">
                Groq API Key
                <span className="field-hint">stored in session only, never sent to our servers</span>
              </label>
              <div className="api-key-row">
                <div className={`api-status ${apiStatus}`} />
                <input
                  id="api-key-input"
                  className="field-input"
                  type="password"
                  placeholder="gsk_…"
                  value={localApiKey}
                  onChange={(e) => setLocalApiKey(e.target.value)}
                  autoComplete="off"
                  style={{ flex: 1 }}
                />
              </div>
            </div>
          </div>

          {/* Models */}
          <div className="settings-section">
            <div className="settings-section-title">Models</div>
            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="llm-model-input">LLM Model</label>
                <input
                  id="llm-model-input"
                  className="field-input"
                  value={localSettings.model}
                  onChange={(e) => set('model', e.target.value)}
                  placeholder="openai/gpt-oss-120b"
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="transcription-model-input">
                  Transcription Model
                  <span className="field-hint">whisper-large-v3-turbo = faster</span>
                </label>
                <input
                  id="transcription-model-input"
                  className="field-input"
                  value={localSettings.transcriptionModel}
                  onChange={(e) => set('transcriptionModel', e.target.value)}
                  placeholder="whisper-large-v3"
                />
              </div>
            </div>
          </div>

          {/* Context & Timing */}
          <div className="settings-section">
            <div className="settings-section-title">Context &amp; Timing</div>
            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="suggestion-ctx-input">
                  Suggestion Context
                  <span className="field-hint">chars of transcript</span>
                </label>
                <input
                  id="suggestion-ctx-input"
                  className="field-input"
                  type="number"
                  min="500"
                  max="20000"
                  value={localSettings.suggestionContextChars}
                  onChange={(e) => set('suggestionContextChars', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="chat-ctx-input">
                  Chat Context
                  <span className="field-hint">chars of transcript</span>
                </label>
                <input
                  id="chat-ctx-input"
                  className="field-input"
                  type="number"
                  min="1000"
                  max="128000"
                  value={localSettings.chatContextChars}
                  onChange={(e) => set('chatContextChars', e.target.value)}
                />
              </div>
            </div>
            <div className="field" style={{ maxWidth: '50%' }}>
              <label className="field-label" htmlFor="refresh-interval-input">
                Auto-Refresh Interval
                <span className="field-hint">seconds</span>
              </label>
              <input
                id="refresh-interval-input"
                className="field-input"
                type="number"
                min="10"
                max="300"
                value={localSettings.refreshInterval}
                onChange={(e) => set('refreshInterval', e.target.value)}
              />
            </div>
          </div>

          {/* Prompts */}
          <div className="settings-section">
            <div className="settings-section-title">Prompts</div>
            <div className="field">
              <label className="field-label" htmlFor="suggestion-prompt-input">Live Suggestions Prompt</label>
              <textarea
                id="suggestion-prompt-input"
                className="field-textarea"
                style={{ minHeight: 140 }}
                value={localSettings.suggestionPrompt}
                onChange={(e) => set('suggestionPrompt', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="click-prompt-input">Click-to-Expand Prompt</label>
              <textarea
                id="click-prompt-input"
                className="field-textarea"
                style={{ minHeight: 110 }}
                value={localSettings.clickPrompt}
                onChange={(e) => set('clickPrompt', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="chat-prompt-input">Chat System Prompt</label>
              <textarea
                id="chat-prompt-input"
                className="field-textarea"
                style={{ minHeight: 80 }}
                value={localSettings.chatPrompt}
                onChange={(e) => set('chatPrompt', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={handleReset}>Reset to Defaults</button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button id="settings-save-btn" className="btn btn-primary" onClick={handleSave}>Save Settings</button>
          </div>
        </div>
      </div>
    </div>
  );
}
