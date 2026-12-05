export async function onRequest({ request, env }) {
  const upstream = env.SIEL_WORKER_URL;
  if (!upstream) {
    return new Response("SIEL_WORKER_URL não configurada.", { status: 503 });
  }

  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, upstream);
  const headers = new Headers(request.headers);

  // A chamada é feita server-side pelo Pages. O Worker recebe a sessão,
  // mas não precisa validar o Origin do navegador contra outro hostname.
  headers.delete("host");
  headers.delete("origin");

  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }

  const response = await fetch(target, init);
  const responseHeaders = new Headers(response.headers);
  responseHeaders.delete("access-control-allow-origin");
  responseHeaders.delete("access-control-allow-credentials");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders
  });
}
