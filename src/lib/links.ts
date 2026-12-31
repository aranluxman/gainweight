/** Web links people paste into recipes. Used by the app before it shows a link, and by the server before it opens one. */

/** A normal public web address, or null. No IP addresses, no ports, no logins, no names that only exist inside a network. */
export function publicUrl(link: string, base?: string): URL | null {
  let u: URL;
  try {
    u = new URL(base ? link : /^[a-z][a-z\d+.-]*:/i.test(link) ? link : `https://${link}`, base);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.port || u.username || u.password) return null;
  // The URL parser turns every way to write an IPv4 address into dotted numbers, so one check covers them all.
  if (!host.includes('.') || host.includes(':') || host.startsWith('[') || /^[\d.]+$/.test(host)) return null;
  if (/\.(local|localhost|internal|intranet|lan|home|corp|test|invalid|example|onion|arpa)$/.test(host) || /(^|\.)(nip|sslip|xip)\.io$/.test(host)) return null;
  return u;
}

/** "allrecipes.com" */
export const siteName = (link: string) => publicUrl(link)?.hostname.replace(/^(www|m)\./, '') ?? '';
