export const name = "helm";
export const inject = ["webServer"];

export const ROUTE = "/integrations/helm";
export const DEFAULT_HELM_BASE_URL = "https://qqweasdzxc.github.io/HELM/";

export function resolveHelmUrl(baseUrl = process.env.HELM_BASE_URL ?? DEFAULT_HELM_BASE_URL) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("HELM_BASE_URL must be a valid URL");
  }
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.search || url.hash) {
    throw new Error("HELM_BASE_URL must use HTTPS without credentials, query parameters, or a fragment");
  }
  url.searchParams.set("host", "deepseek-harness");
  return url.href;
}

export function apply(ctx, { baseUrl } = {}) {
  ctx.effect(
    () => ctx.webServer.register({
      kind: "exact",
      path: ROUTE,
      handler: async (_request, response) => {
        try {
          response.writeHead(307, {
            location: resolveHelmUrl(baseUrl),
            "cache-control": "no-store",
          });
          response.end();
        } catch {
          response.writeHead(503, {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "no-store",
          });
          response.end("HELM is unavailable. Check HELM_BASE_URL.");
        }
      },
    }),
    "helm: hosted app route",
  );
}
