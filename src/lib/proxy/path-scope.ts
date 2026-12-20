export type ProxyPathScope = "public" | "admin" | "api" | "auth";

export function classifyProxyPath(pathname: string): ProxyPathScope {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return "admin";
  }
  if (pathname === "/auth" || pathname.startsWith("/auth/")) {
    return "auth";
  }
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return "api";
  }
  return "public";
}

export function requiresConvexAuthMiddleware(pathname: string): boolean {
  // This service webhook authenticates the pipeline secret in its handler.
  if (pathname === "/api/guide/revalidate") return false;
  const scope = classifyProxyPath(pathname);
  return scope === "admin" || scope === "api";
}

export function requiresI18nMiddleware(pathname: string): boolean {
  return classifyProxyPath(pathname) === "public";
}
