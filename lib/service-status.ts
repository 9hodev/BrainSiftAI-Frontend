import axiosInstance from "@/lib/axios"

/*
 * Tracks whether the backend is usable, from the outcome of every API call,
 * so the UI can explain an outage instead of failing silently.
 *   ok       - last call succeeded
 *   db-down  - backend answered 503 DATABASE_UNAVAILABLE
 *   offline  - the backend could not be reached at all
 */
export type ServiceState = "ok" | "db-down" | "offline"

let state: ServiceState = "ok"
const listeners = new Set<(s: ServiceState) => void>()

export function getServiceState() {
    return state
}

export function setServiceState(next: ServiceState) {
    if (next === state) return
    state = next
    listeners.forEach((l) => l(next))
}

export function subscribeServiceState(listener: (s: ServiceState) => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}

let installed = false

/** Observes every axios response; safe to call more than once. */
export function installServiceStatusInterceptor() {
    if (installed) return
    installed = true
    axiosInstance.interceptors.response.use(
        (response) => {
            setServiceState("ok")
            return response
        },
        (error) => {
            const status = error?.response?.status
            if (status === 503 && error.response?.data?.code === "DATABASE_UNAVAILABLE") {
                setServiceState("db-down")
            } else if (!error?.response && error?.code !== "ERR_CANCELED" && error?.name !== "CanceledError") {
                setServiceState("offline")
            } else if (status && status < 500) {
                // The server answered normally (e.g. 401/404): it is up.
                setServiceState("ok")
            }
            return Promise.reject(error)
        }
    )
}

/** Asks the backend whether the database is reachable again. */
export async function recheckService(): Promise<ServiceState> {
    try {
        await axiosInstance.get("/health?db=1")
        setServiceState("ok")
    } catch {
        // the interceptor already set db-down/offline
    }
    return state
}
