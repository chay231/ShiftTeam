/**
 * Search with the hit picked out.
 *
 * The needle is matched case-insensitively; the matched slice is wrapped in a
 * `mark` that only uses the theme's accent tokens, so it reads in both colour
 * modes.
 */

import {Fragment} from 'react';
import {matchesSearchWord, tokenizeSearchQuery} from '../../data/search';

const WORD_PART_RE = /([\p{L}\p{N}]+)/gu;

export function createHighlighter(needle: string) {
  const queryTokens = tokenizeSearchQuery(needle);

  return (text: string): React.ReactNode => {
    if (queryTokens.length === 0) {
      return text;
    }
    const parts = text.split(WORD_PART_RE);
    if (parts.length <= 1) {
      return text;
    }

    let hasHit = false;
    const nodes = parts.map((part, idx) => {
      if (idx % 2 === 1 && queryTokens.some((token) => matchesSearchWord(part, token))) {
        hasHit = true;
        return (
          <mark
            key={idx}
            style={{
              background: 'var(--color-accent-muted)',
              color: 'inherit',
              borderRadius: 'var(--radius-inner)',
              padding: '0 0.15em',
            }}
          >
            {part}
          </mark>
        );
      }
      return <Fragment key={idx}>{part}</Fragment>;
    });

    return hasHit ? nodes : text;
  };
}
