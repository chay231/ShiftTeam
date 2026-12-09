import {Link as RouterLink} from 'react-router-dom';
import type {ReactNode} from 'react';

/**
 * A router-aware link component for Astryx's `as` prop.
 *
 * Astryx renders an `<a>` by default and passes `href` to the custom
 * component; this one turns that into a client-side react-router navigation
 * instead of a full page load.
 */
export function AppLink({
  href,
  children,
  ...rest
}: {
  href?: string;
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <RouterLink to={href ?? '/'} className={rest.className} style={rest.style}>
      {children}
    </RouterLink>
  );
}
