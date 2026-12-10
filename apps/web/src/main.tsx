import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./app/App";
import "./styles.css";
import "./focus.css";
import "./premium.css";
import "./family.css";
import "./application.css";
import "./theme.css";
import "./auth.css";
import "./home-design.css";
// Keep the approved visual tokens as the final compatibility layer during CSS migration.
import "./tokens.css";
import "./foundation.css";
import "./components.css";
import "./layout.css";
import "./content.css";
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 2000 } } });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
);
