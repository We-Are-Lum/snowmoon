/**
 * The page a Bluesky sign-in comes back to (Nate, 2026-12-04: "if I sign in it doesn't navigate back to the page I was
 * on"): a path on this site only, never another site's (no "//host", no scheme, no backslash), never a sign-in page.
 * Plain, so the tests can read it without the browser's modules.
 */
export const safeReturn = (p: string | null): p is string => !!p && /^\/(?!\/)[^\s\\]*$/.test(p) && !p.startsWith('/sign-in/') && p.length <= 500;
