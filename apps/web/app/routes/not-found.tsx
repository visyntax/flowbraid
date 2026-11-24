import { useLocation } from "react-router";
import { ErrorPage } from "../components/ui/error-page";
import { resources } from "../i18n/resources";
import { localeFromPathname } from "../routing/manifest";

export const meta = ({ location }: { location: { pathname: string } }) => [
  {
    title: `${resources[localeFromPathname(location.pathname)].translation.notFoundTitle} — Flowbraid`,
  },
  { name: "robots", content: "noindex" },
];

export default function NotFound() {
  const { pathname } = useLocation();
  return <ErrorPage locale={localeFromPathname(pathname)} kind="not-found" />;
}
