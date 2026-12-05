'use client';

import React, { useRef } from 'react';

/**
 * Splits text on bracketed placeholder tokens (default `[Placeholder]`) and wraps
 * each token in yellow highlight styling matching `HighlightedTextarea`.
 */
export const renderBracketHighlights = (
  text: string,
  options?: { highlightRegex?: RegExp; transparentText?: boolean }
) => {
  if (typeof text !== 'string') return null;
  const regex = options?.highlightRegex ?? /\[(.*?)\]/g;
  const parts = text.split(regex);
  const markClass = options?.transparentText
    ? 'bg-yellow-200 border-b-2 border-yellow-400 text-transparent rounded-sm px-0.5'
    : 'bg-yellow-200 border-b-2 border-yellow-400 text-stone-900 rounded-sm px-0.5';

  return parts.map((part, i) =>
    i % 2 === 0 ? (
      <span key={i}>{part}</span>
    ) : (
      <mark key={i} className={markClass}>
        [{part}]
      </mark>
    )
  );
};

interface HighlightedTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  highlightRegex?: RegExp;
}

export default function HighlightedTextarea({
  value,
  onChange,
  onBlur,
  className = '',
  highlightRegex = /\[(.*?)\]/g,
  ...props
}: HighlightedTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop;
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const renderHighlights = (text: string) => {
    if (typeof text !== 'string') return null;
    // Ensure a trailing break so backdrop height matches when typing new lines
    return (
      <>
        {renderBracketHighlights(text, { highlightRegex, transparentText: true })}
        <br />
      </>
    );
  };

  // We extract padding and font related classes to ensure they align, but the simplest way is to apply the className to the wrapper for styling (background/border)
  // and manually match the textarea padding. Wait, it's easier to apply className to a relative container, and let the textarea/backdrop be absolute inside it without their own padding?
  // No, the user passed `px-4 py-3.5` in className. If we put it on the wrapper, the wrapper has padding. The children (textarea and backdrop) will fill the content-box.

  return (
    <div className={`relative w-full h-full ${className}`}>
      <div className="relative w-full h-full">
        {/* Backdrop for highlights - absolute within the padded content box */}
        <div
          ref={backdropRef}
          className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none whitespace-pre-wrap wrap-break-word"
          style={{ color: 'transparent' }}
          aria-hidden="true"
        >
          {renderHighlights(value)}
        </div>

        {/* Actual interactive textarea - fills the padded content box */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          onScroll={handleScroll}
          className="absolute inset-0 w-full h-full resize-none outline-none custom-scrollbar"
          style={{ 
            backgroundColor: 'transparent', 
            border: 'none', 
            color: 'inherit',
            padding: '0',
            margin: '0',
            fontFamily: 'inherit',
            fontSize: 'inherit',
            lineHeight: 'inherit'
          }}
          {...props}
        />
      </div>
    </div>
  );
}
