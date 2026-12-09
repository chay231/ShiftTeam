/**
 * Search with the hit picked out.
 *
 * The needle is matched case-insensitively; the matched slice is wrapped in a
 * `mark` that only uses the theme's accent tokens, so it reads in both colour
 * modes.
 */

export function createHighlighter(needle: string) {
  const trimmed = needle.trim();

  return (text: string): React.ReactNode => {
    if (!trimmed) {
      return text;
    }
    const index = text.toLowerCase().indexOf(trimmed.toLowerCase());
    if (index < 0) {
      return text;
    }
    return (
      <>
        {text.slice(0, index)}
        <mark
          style={{
            background: 'var(--color-accent-muted)',
            color: 'inherit',
            borderRadius: 'var(--radius-inner)',
            padding: '0 0.15em',
          }}
        >
          {text.slice(index, index + trimmed.length)}
        </mark>
        {text.slice(index + trimmed.length)}
      </>
    );
  };
}
