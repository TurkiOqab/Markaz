import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import App from "./App";
import "./index.css";
import { startArDigits } from "./lib/arDigits";

document.documentElement.setAttribute("lang", "ar");
document.documentElement.setAttribute("dir", "rtl");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toaster position="top-center" richColors />
  </StrictMode>,
);

// Display-only Arabic-Indic digits (٠-٩) across the whole app via a single
// MutationObserver on document.body. Inputs/textareas/contenteditable keep
// Western digits (the backend expects those). Started AFTER React mounts so
// the initial render is also caught by the walk() in startArDigits.
startArDigits(document.body);
