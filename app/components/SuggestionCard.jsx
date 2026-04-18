'use client';

/**
 * SuggestionCard
 * A single tappable suggestion card showing type badge, title, preview.
 * Clicking fires onSelect(suggestion).
 */

const TYPE_LABELS = {
  question:     '❓ Question',
  answer:       '✅ Answer',
  talking:      '🎯 Talking Point',
  talking_point:'🎯 Talking Point',
  factcheck:    '🔍 Fact-Check',
  clarify:      '💡 Clarify',
};

const TYPE_CLASS = {
  question:      'question',
  answer:        'answer',
  talking:       'talking',
  talking_point: 'talking',
  factcheck:     'factcheck',
  clarify:       'clarify',
};

export function SuggestionCard({ suggestion, onSelect, isLoading = false }) {
  if (isLoading) {
    return (
      <div className="skeleton-card" aria-busy="true">
        <div className="skeleton-line short" />
        <div className="skeleton-line med" style={{ marginTop: '6px' }} />
        <div className="skeleton-line full" />
        <div className="skeleton-line full" style={{ width: '65%' }} />
      </div>
    );
  }

  const { type, title, preview } = suggestion;
  const badgeClass = TYPE_CLASS[type] || 'talking';
  const label = TYPE_LABELS[type] || '🎯 Insight';

  return (
    <button
      className={`suggestion-card ${badgeClass}`}
      onClick={() => onSelect(suggestion)}
      aria-label={`Suggestion: ${title}`}
    >
      <div className="card-header">
        <span className={`type-badge ${badgeClass}`}>{label}</span>
      </div>
      <div className="card-title">{title}</div>
      <div className="card-preview">{preview}</div>
      <div className="card-cta">
        <span>Get detailed answer</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2.5 6h7M6.5 3l3 3-3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
    </button>
  );
}
