import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "../lib/api.ts";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: async () => (await api.health.$get()).json(),
  });
  return (
    <main className="p-6">
      <h1 className="text-2xl">NBA Stat Analyzer</h1>
      <p>API: {health.data?.ok ? "online" : "checking…"}</p>
    </main>
  );
}
