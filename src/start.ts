import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start"
import { agentResponse, applyAcceptVary } from "@/lib/agent-representation"

/**
 * Content negotiation for agents, plus the `Vary` header that makes it cacheable.
 *
 * TanStack Start's own guard answers a request that accepts neither HTML nor the
 * full wildcard with a bare 406, which cannot serve this app's
 * Markdown representation or its route-specific 404/406 recovery bodies. A global
 * request middleware runs before the router handler, so it answers those first.
 *
 * Found by convention (`defaultEntry: "start"` under `srcDirectory`, like
 * `src/router.tsx`); there is no registration line elsewhere.
 */
const agentContentNegotiation = createMiddleware({ type: "request" }).server(
  async ({ request, next }) => {
    const direct = agentResponse(request)
    if (direct) return direct

    const result = await next()

    // Vary: Accept keeps a shared cache from handing stored HTML to an agent that
    // asked for markdown (or the reverse); the rules live in `applyAcceptVary`.
    //
    // Headers are mutated in place: `createStartHandler` reads
    // `response.serverSsrCleanup === "stream"` off this object to finish the SSR
    // render, and a replacement Response would drop it and cut streaming short.
    applyAcceptVary(result.response.headers, new URL(request.url).pathname)
    return result
  }
)

// The framework adds this check by itself only when an app has no start instance.
// Without it, any other website could make its visitors' browsers call this
// site's server functions and raise view counts.
const sameOriginServerFns = createCsrfMiddleware({
  filter: ({ handlerType }) => handlerType === "serverFn",
})

// Answers from server functions are view counts, which change from one request
// to the next. Set here, not in a handler: a loader also runs the handler while
// rendering a page on the server, and the header would land on that page.
const uncachedServerFns = createMiddleware({ type: "request" }).server(
  async ({ handlerType, next }) => {
    const result = await next()
    if (handlerType === "serverFn") {
      result.response.headers.set("cache-control", "no-store")
    }
    return result
  }
)

export const startInstance = createStart(() => ({
  requestMiddleware: [
    sameOriginServerFns,
    uncachedServerFns,
    agentContentNegotiation,
  ],
}))
