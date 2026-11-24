import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";
import { localeFromPathname } from "./routing/manifest";

// The shared SPA fallback is built in English, even for /ko/* requests.
// Align its lang with the initial React render; hydration may retain stale attributes.
document.documentElement.lang = localeFromPathname(window.location.pathname);

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
  );
});
