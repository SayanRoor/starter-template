interface CookieAttributes {
  httpOnly?: boolean;
  secure?: boolean;
  path?: string;
  sameSite?: 'lax' | 'strict' | 'none';
  maxAge?: number;
  domain?: string;
}

export function setSessionCookie(name: string, value: string, attributes: CookieAttributes) {
  const parts = [`${name}=${value}`];

  if (attributes.path) parts.push(`path=${attributes.path}`);
  if (attributes.maxAge !== undefined) parts.push(`max-age=${attributes.maxAge}`);
  if (attributes.sameSite) parts.push(`samesite=${attributes.sameSite}`);
  if (attributes.secure) parts.push('secure');
  if (attributes.domain) parts.push(`domain=${attributes.domain}`);
  // Note: httpOnly cookies cannot be set via document.cookie.
  // The backend should set httpOnly cookies via response headers.
  // For now, we set the cookie without httpOnly for client-side auth.

  document.cookie = parts.join('; ');
}
