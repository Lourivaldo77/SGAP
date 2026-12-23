(function registerApiService(global) {
  "use strict";

  class ApiError extends Error {
    constructor(message, options = {}) {
      super(message);
      this.name = "ApiError";
      this.status = options.status ?? null;
      this.code = options.code ?? "API_ERROR";
    }
  }

  const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(global.location.hostname);
  const localApiOrigin = new URL(global.location.origin);
  localApiOrigin.port = "3000";
  localApiOrigin.pathname = "/api";
  const fallbackBase = localDevelopment ? localApiOrigin.toString().replace(/\/$/, "") : `${global.location.origin}/api`;
  const configuredBase = global.SGAP_API_BASE_URL
    || global.document.querySelector('meta[name="sgap-api-base-url"]')?.content
    || fallbackBase;
  const baseUrl = configuredBase.replace(/\/+$/, "");
  const defaultTimeoutMs = 10_000;

  function buildUrl(path, params) {
    const normalizedPath = String(path).replace(/^\/+/, "");
    const url = new URL(`${baseUrl}/${normalizedPath}`, global.location.href);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "") continue;
        if (Array.isArray(value)) {
          for (const entry of value) url.searchParams.append(key, String(entry));
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }

    return url;
  }

  async function request(method, path, options = {}) {
    const { params, body, headers: customHeaders, signal: callerSignal, timeoutMs = defaultTimeoutMs } = options;
    const controller = new AbortController();
    const timeoutId = global.setTimeout(() => controller.abort("timeout"), timeoutMs);
    const abortFromCaller = () => controller.abort(callerSignal.reason || "aborted");

    if (callerSignal?.aborted) abortFromCaller();
    else callerSignal?.addEventListener("abort", abortFromCaller, { once: true });

    const headers = new Headers({ Accept: "application/json", ...customHeaders });
    if (body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

    try {
      const response = await global.fetch(buildUrl(path, params), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "include",
        signal: controller.signal,
      });

      if (response.status === 204) return null;

      const contentType = response.headers.get("content-type") || "";
      if (!/\bjson\b/i.test(contentType)) {
        throw new ApiError(response.ok ? "The API returned a non-JSON response" : `Request failed (${response.status})`, {
          status: response.status,
          code: "INVALID_RESPONSE",
        });
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new ApiError("The API returned invalid JSON", { status: response.status, code: "INVALID_JSON" });
      }

      if (!response.ok) {
        const message = typeof payload?.error === "string" ? payload.error : `Request failed (${response.status})`;
        throw new ApiError(message, { status: response.status, code: payload?.code || "HTTP_ERROR" });
      }

      return payload;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted) {
        const timedOut = controller.signal.reason === "timeout";
        throw new ApiError(timedOut ? "The API request timed out" : "The API request was cancelled", {
          code: timedOut ? "TIMEOUT" : "ABORTED",
        });
      }
      throw new ApiError("Unable to reach the API", { code: "NETWORK_ERROR" });
    } finally {
      global.clearTimeout(timeoutId);
      callerSignal?.removeEventListener("abort", abortFromCaller);
    }
  }

  global.SGAPApi = Object.freeze({
    ApiError,
    baseUrl,
    get: (path, options) => request("GET", path, options),
    post: (path, body, options = {}) => request("POST", path, { ...options, body }),
    put: (path, body, options = {}) => request("PUT", path, { ...options, body }),
    patch: (path, body, options = {}) => request("PATCH", path, { ...options, body }),
    delete: (path, options) => request("DELETE", path, options),
  });
})(window);
