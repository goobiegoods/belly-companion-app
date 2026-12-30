import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { initViewportTracking } from "./lib/viewport";
import { initAnalytics } from "./lib/analytics";
import "./index.css";
import { keepLandingVisit } from "./lib/bellaverse";

// Before any sign-in redirect: keep the lights she found on the landing page.
keepLandingVisit();

initViewportTracking();
initAnalytics();

createRoot(document.getElementById("root")!).render(<App />);
