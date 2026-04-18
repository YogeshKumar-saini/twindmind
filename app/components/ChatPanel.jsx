'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * ChatPanel
 * Streaming SSE chat. Handles both suggestion click-throughs and manual input.
 * Single continuous session — no persistence across page reloads.
 */
export function ChatPanel({ apiKey, settings, transcript, pendingSuggestion, onSuggestionConsumed, onMessagesChange }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const abortRef = useRef(null);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Sync messages to parent for export (only when idle to prevent excessive re-renders)
  useEffect(() => {
    if (!isStreaming) {
      onMessagesChange?.(messages);
    }
  }, [messages, isStreaming, onMessagesChange]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  // Handle incoming suggestion click
  useEffect(() => {
    if (pendingSuggestion) {
      const question = `[${pendingSuggestion.type}] ${pendingSuggestion.title}\n\n${pendingSuggestion.preview}`;
      handleSend(question, true, pendingSuggestion);
      onSuggestionConsumed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSuggestion]);

  const handleSend = useCallback(async (text, isSuggestion = false, suggestion = null) => {
    const userContent = text || input.trim();
    if (!userContent || isStreaming) return;
    if (!isSuggestion) setInput('');

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg = {
      role: 'user',
      content: isSuggestion ? suggestion.title : userContent,
      displayContent: isSuggestion ? suggestion.title : userContent,
      isSuggestion,
      time,
    };

    const assistantMsg = {
      role: 'assistant',
      content: '',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isStreaming: true,
    };

    setMessages((prev) => {
      return [...prev, userMsg, assistantMsg];
    });
    setIsStreaming(true);

    // Build message history for the API (only role+content)
    const historyForApi = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: userContent },
    ];

    try {
      abortRef.current = new AbortController();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortRef.current.signal,
        body: JSON.stringify({
          messages: historyForApi,
          transcript,
          apiKey,
          settings,
          suggestionContext: isSuggestion ? suggestion : null,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: `Error: ${errData.error || 'Unknown error'}`,
            isStreaming: false,
          };
          return updated;
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const dataStr = line.slice(6).trim();
          if (dataStr === '[DONE]') break;

          try {
            const json = JSON.parse(dataStr);
            const token = json.choices?.[0]?.delta?.content || '';
            if (token) {
              accumulated += token;
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  content: accumulated,
                };
                return updated;
              });
            }
          } catch {
            // Partial JSON chunk — ignore
          }
        }
      }
    } catch (e) {
      if (e.name !== 'AbortError') {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: `Error: ${e.message}`,
            isStreaming: false,
          };
          return updated;
        });
      }
    } finally {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = { ...updated[updated.length - 1], isStreaming: false };
        return updated;
      });
      setIsStreaming(false);
    }
  }, [input, isStreaming, messages, transcript, apiKey, settings]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      <div className="col-header">
        <div className="col-title">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 2h8v7H7L5 11V9H2V2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>
          </svg>
          Chat
          <span className="col-badge">session-only</span>
        </div>
      </div>

      <div className="chat-body" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="chat-empty">
            <div className="chat-empty-icon">💬</div>
            <span>Click a suggestion for a detailed answer, or type a question about the conversation.</span>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`chat-message ${msg.role} ${msg.isSuggestion ? 'suggestion-trigger' : ''}`}>
              <div className="chat-bubble">
                {msg.isStreaming && !msg.content ? (
                  '…'
                ) : (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content || ''}</ReactMarkdown>
                )}
                {msg.isStreaming && msg.role === 'assistant' && <span className="cursor-blink" />}
              </div>
              <span className="chat-time">{msg.time}</span>
            </div>
          ))
        )}
      </div>

      <div className="chat-input-area">
        <div className="chat-input-row">
          <textarea
            ref={textareaRef}
            id="chat-input"
            className="chat-input"
            placeholder="Ask anything about the conversation…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isStreaming}
          />
          <button
            id="chat-send-btn"
            className="send-btn"
            onClick={() => handleSend()}
            disabled={!input.trim() || isStreaming}
            aria-label="Send message"
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <path d="M2 7.5h11M8.5 3l4.5 4.5L8.5 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
