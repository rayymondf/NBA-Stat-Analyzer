import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "../components/m3.tsx";

export const Route = createFileRoute("/compare")({
  component: () => (
    <EmptyState icon="info" title="Compare" body="This screen is built in the next step." />
  ),
});
