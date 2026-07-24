/** Lightweight UA parse — no third-party fingerprinting. */
export type ParsedUserAgent = {
  os: string | null;
  browser: string | null;
};

export function parseUserAgent(ua: string | null | undefined): ParsedUserAgent {
  const s = (ua ?? '').trim();
  if (!s) return { os: null, browser: null };

  let os: string | null = null;
  if (/android/i.test(s)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(s)) os = 'iOS';
  else if (/windows nt/i.test(s)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(s)) os = 'macOS';
  else if (/cros/i.test(s)) os = 'Chrome OS';
  else if (/linux/i.test(s)) os = 'Linux';

  let browser: string | null = null;
  if (/edg\//i.test(s)) browser = 'Edge';
  else if (/opr\/|opera/i.test(s)) browser = 'Opera';
  else if (/firefox|fxios/i.test(s)) browser = 'Firefox';
  else if (/crios/i.test(s)) browser = 'Chrome';
  else if (/chrome|chromium/i.test(s) && !/edg\//i.test(s)) browser = 'Chrome';
  else if (/safari/i.test(s) && !/chrome|chromium|crios|android/i.test(s)) browser = 'Safari';
  else if (/msie|trident/i.test(s)) browser = 'IE';

  return { os, browser };
}
