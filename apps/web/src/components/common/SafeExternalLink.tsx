import React, { useMemo } from 'react';
import { getSafeExternalUrl } from '../../utils/urlSafety';

interface SafeExternalLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  url?: string | null;
  allowRelative?: boolean;
}

/**
 * Renders an external anchor opening in a new tab only when `url` passes
 * protocol safety checks (`http:`/`https:`, or relative `/` when enabled).
 */
export const SafeExternalLink: React.FC<SafeExternalLinkProps> = ({
  url,
  allowRelative = false,
  target = '_blank',
  rel = 'noopener noreferrer',
  children,
  ...rest
}) => {
  const safeHref = useMemo(
    () => getSafeExternalUrl(url, { allowRelative }),
    [url, allowRelative],
  );

  if (!safeHref) return null;

  return (
    <a href={safeHref} target={target} rel={rel} {...rest}>
      {children}
    </a>
  );
};
