import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { parsePlainSearch, stringifyPlainSearch } from "./lib/search.ts";
import { routeTree } from "./routeTree.gen.ts";
import "./styles.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5 * 60_000, retry: 1 } },
});
const router = createRouter({
  routeTree,
  context: { queryClient },
  // Plain query strings (?ids=1,2&season=2025-26) instead of the default JSON encoding,
  // which would turn ids=1641705 into ids="1641705". Each route validates its own values.
  parseSearch: parsePlainSearch,
  stringifySearch: stringifyPlainSearch,
  // Start loading a page's code and data when the pointer rests on (or focuses) a link,
  // so most pages open with their data already there. React Query decides freshness.
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  // Going back returns to where you were on the page.
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}
