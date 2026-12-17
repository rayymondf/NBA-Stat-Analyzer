import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "../components/m3.tsx";

export const Route = createFileRoute("/players")({
  component: () => (
    <EmptyState icon="info" title="Players" body="This screen is built in the next step." />
  ),
});
