import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "../components/m3.tsx";

export const Route = createFileRoute("/model")({
  component: () => (
    <EmptyState icon="info" title="Model" body="This screen is built in the next step." />
  ),
});
