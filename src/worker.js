const PUBLIC_KEY_ROUTES = new Set(["/api/stats", "/api/commands", "/api/health"]);
const FORWARDED_HEADERS = [
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "cookie",
  "user-agent",
  "origin",
  "referer",
  "x-request-id",
];

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [key, val] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, val);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Reenviar /api y /api/* (incluyendo /api/oauth/callback, /api/auth/*, /api/tickets/*) al bot
    const isApi = url.pathname === "/api" || url.pathname.startsWith("/api/");

    if (isApi) {
      const rawApiUrl = (env.REDBOT_API_URL || "").trim() || "https://api.redbot.me";
      const base = rawApiUrl.replace(/\/+$/, "");
      const target = `${base}${url.pathname}${url.search}`;

      const headers = new Headers();
      for (const name of FORWARDED_HEADERS) {
        const val = request.headers.get(name);
        if (val) headers.set(name, val);
      }
      if (!headers.has("user-agent")) {
        headers.set("user-agent", "RedBot-Web-Worker/1.0");
      }

      const clientIp = request.headers.get("CF-Connecting-IP");
      if (clientIp) {
        headers.set("X-Forwarded-For", clientIp);
      }
      headers.set("X-Forwarded-Proto", url.protocol.replace(":", ""));

      const normalizedPath = url.pathname.replace(/\/+$/, "") || "/api";
      const isPublicCacheable =
        (request.method === "GET" || request.method === "HEAD") &&
        PUBLIC_KEY_ROUTES.has(normalizedPath);

      // Solo inyectar REDBOT_API_KEY en endpoints públicos de datos explícitamente permitidos
      if (
        env.REDBOT_API_KEY &&
        PUBLIC_KEY_ROUTES.has(normalizedPath) &&
        !headers.has("Authorization")
      ) {
        headers.set("Authorization", `Bearer ${env.REDBOT_API_KEY}`);
      }

      const timeoutMs =
        normalizedPath.startsWith("/api/download") || normalizedPath.includes("/custombot")
          ? 45000
          : 15000;

      try {
        const res = await fetch(target, {
          method: request.method,
          headers,
          body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
          redirect: "manual",
          signal: AbortSignal.timeout(timeoutMs),
        });

        const resHeaders = new Headers(res.headers);
        if (isPublicCacheable && res.status === 200) {
          resHeaders.set(
            "Cache-Control",
            normalizedPath === "/api/health"
              ? "public, max-age=15, stale-while-revalidate=30"
              : "public, max-age=60, stale-while-revalidate=300"
          );
        }
        return new Response(res.body, {
          status: res.status,
          statusText: res.statusText,
          headers: resHeaders,
        });
      } catch {
        return new Response(JSON.stringify({ error: "Upstream unavailable" }), {
          status: 502,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      }
    }

    // Todo lo demás sirve los archivos estáticos (HTML/CSS/JS) con cabeceras de seguridad
    const assetRes = await env.ASSETS.fetch(request);
    return withSecurityHeaders(assetRes);
  },
};
