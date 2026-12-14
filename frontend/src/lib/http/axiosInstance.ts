import Axios from "axios";

import { API_ROOT_URL } from "config";

import { normalizeError } from "./interceptors/errorInterceptor";

// Django session auth: the browser sends the session cookie itself, and axios copies the
// `csrftoken` cookie into the X-CSRFToken header on same-origin unsafe requests.
const axios = Axios.create({
  baseURL: `${API_ROOT_URL}/api/v1`, // services use paths like "/invoices/"
  headers: { "Content-Type": "application/json" },
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
  timeout: 20_000,
});

let onUnauthorized: (() => void) | null = null;

/** Called when any request gets 401 (session expired or signed out elsewhere). */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

axios.interceptors.response.use(
  (response) => response.data,
  (error: unknown) => {
    const appError = normalizeError(error);
    if (appError.statusCode === 401) onUnauthorized?.();
    return Promise.reject(appError);
  },
);

export { axios };
