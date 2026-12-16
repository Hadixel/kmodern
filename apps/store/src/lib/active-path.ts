/*
 * One active-route rule for every navigation surface.
 *
 * The header's category pill and the mobile menu both mark the current page, and the rule is the
 * same in both: an exact match, or a descendant of the link's href, with `/` matching only itself
 * (otherwise every route would be an active home link).
 */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
