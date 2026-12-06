import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "../stores/auth.store";
import { useToastStore } from "../stores/toast.store";
import { extractErrorMessage } from "../utiles/error.utiles";


export const client: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  withCredentials: true,
})


// On 401 (or 403 InvalidTokenException) try refresh once, queue concurrent requests, redirect on failure
let isRefreshing = false
/** Requests that failed while a refresh was running: retried if it succeeds, rejected if it fails */
let queue: Array<{ retry: () => void; fail: (reason: unknown) => void }> = []

client.interceptors.response.use(
  (res) => res,// request succeeded just pass it through, do nothing
  async (error) => {// request failed run this
    const auth = useAuthStore();
    const toast = useToastStore();
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }// the original request that failed

    // A 401/403 on the login endpoint itself is never "session expired"
    // — there was no session yet. It's a genuine wrong-credentials
    // failure and must reject normally so LoginPage.vue's own catch
    // block actually receives it, instead of being silently swallowed
    // into a doomed refresh attempt that ends in a hard redirect before
    // the real error ever surfaces.
    const isLoginRequest = original?.url?.endsWith('/sessions') && original?.method?.toLowerCase() === 'post'
    // The refresh and logout calls themselves are never refreshed and retried (that would loop)
    const isSessionCall = !!original?.url && /\/sessions\/(refresh|logout)$/.test(original.url)
    // Backend signals an expired/invalid token two different ways depending on the endpoint:
    // a plain 401, or a 403 with code 'InvalidTokenException'. Both should trigger the same
    // silent refresh-and-retry flow.
    const isExpiredToken =
      !isLoginRequest && !isSessionCall &&
      (error.response?.status === 401 ||
        (error.response?.status === 403 && error.response?.data?.code === 'InvalidTokenException'))

    if (isExpiredToken && !original._retry) {// token expired && we haven't already tried once (prevents infinite loops)
      original._retry = true

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push({ retry: () => resolve(client(original)), fail: reject })
        })
      }

      isRefreshing = true
      try {
        await auth.refresh()
        queue.forEach(item => item.retry())
        queue = []
        return client(original)
      } catch (refreshError) {
        queue.forEach(item => item.fail(refreshError))
        queue = []
        auth.clear() // forget who was logged in (the server already removed the cookies)
        window.location.href = '/login' // back to the login page
      } finally {
        isRefreshing = false // always reset the flag, success or failure
      }
    }
    // LoginPage.vue already shows its own, correct local error message
    // for a failed login — the global toast here would otherwise show
    // a misleading "session expired" message instead.
    if (!isExpiredToken && !isLoginRequest) {
      toast.show(extractErrorMessage(error))
    }
    return Promise.reject(error)
  }
)