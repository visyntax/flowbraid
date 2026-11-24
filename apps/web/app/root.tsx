import type { ReactNode } from "react";
import { Links, Meta, Scripts, useLocation } from "react-router";
import { ErrorPage } from "./components/ui/error-page";
import { PageFrame } from "./components/ui/page-frame";
import { LocaleProvider } from "./i18n/provider";
import { rememberedLocaleScript } from "./routing/locale-memory";
import { localeFromPathname, pageIdFromPathname } from "./routing/manifest";
import "./app.css";

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    // data-page lets the stylesheet reserve the scrollbar gutter on the workspace and the samples.
    <html lang={localeFromPathname(pathname)} data-page={pageIdFromPathname(pathname) ?? "none"}>
      <head>
        <meta charSet="utf-8" />
        {/* Moves to the remembered language before the stylesheets and the app. */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Only a fixed function and its storage key are serialized.
          dangerouslySetInnerHTML={{ __html: rememberedLocaleScript }}
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
        {/* Points models at llms.txt, which leads to the document format they write in. */}
        <link rel="describedby" href="/llms.txt" />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <LocaleProvider locale={localeFromPathname(pathname)}>
      <PageFrame />
    </LocaleProvider>
  );
}

export function ErrorBoundary() {
  const { pathname } = useLocation();
  return <ErrorPage locale={localeFromPathname(pathname)} kind="error" />;
}
