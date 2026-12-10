import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./app/App";
import { ToastProvider } from "./components/ui/ToastProvider";
import { ConfirmProvider } from "./components/ui/ConfirmProvider";
// Legacy layers: preserve their order until visual snapshots approve further consolidation.
import "./styles.css";
import "./focus.css";
import "./premium.css";
import "./family.css";
import "./application.css";
import "./theme.css";
import "./auth.css";
import "./home-design.css";
// Foundation layers: tokens first, then shared behavior, layout and refinements.
import "./tokens.css";
import "./foundation.css";
import "./components.css";
import "./layout.css";
import "./content.css";
import "./controls.css";
import "./lists.css";
import "./finance.css";
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 2000 } } });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <ToastProvider><ConfirmProvider><App /></ConfirmProvider></ToastProvider>
  </QueryClientProvider>,
);
