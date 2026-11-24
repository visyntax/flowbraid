import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { type MetaFunction, useLocation, useNavigate } from "react-router";
import { LinkButton } from "../components/ui/button";
import { openDocumentStorage } from "../components/workspace/document-store";
import { importSharedDocument } from "../components/workspace/share-import";
import {
  type ShareFailure,
  ShareFailureMessage,
  ShareMessage,
  ShareScriptMessage,
  ShareStatus,
} from "../components/workspace/share-message";
import { resources } from "../i18n/resources";
import { localeFromPathname, pathFor } from "../routing/manifest";
import styles from "./import.module.css";

// No hreflang links: the page copies whatever document its link carries, so it is not indexed.
export const meta: MetaFunction = ({ location }) => {
  const messages = resources[localeFromPathname(location.pathname)].translation;
  return [
    { title: `${messages.importShared} — Flowbraid` },
    { name: "description", content: messages.importSharedDescription },
    { name: "robots", content: "noindex" },
  ];
};

/** What the page shows: the static page and the first render are still copying. */
type Shown =
  | { status: "copying" }
  | { status: "unavailable" }
  | { status: "failed"; failure: ShareFailure };

/**
 * Copies the document a share link carries into the workspace. The share page's "Copy to my
 * workspace" opens this page with the same address after "#", in a new tab when the share page
 * sits in another site's iframe, so that the copy lands in the storage of the workspace the reader
 * opens on their own. Like the samples page, the page saves a copy, remembers it as the document
 * opened last and moves on to the workspace in place of itself; without a link it just moves on.
 * When storage is blocked, the link gives no document or storage refuses the copy, it says why in
 * the middle of the page and keeps its address, so reloading tries again. The document travels
 * after "#", which only scripts read: the prerendered page says what it is doing, or, without
 * scripts, that it needs them.
 */
export default function Import() {
  const { t } = useTranslation();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const locale = localeFromPathname(pathname);
  const workspace = pathFor("workspace", locale);
  const [shown, setShown] = useState<Shown>({ status: "copying" });
  useEffect(() => {
    const storage = openDocumentStorage();
    if (!storage) {
      setShown({ status: "unavailable" });
      return;
    }
    setShown({ status: "copying" });
    // Development runs effects twice: the first run is aborted before it saves.
    const controller = new AbortController();
    importSharedDocument(hash, storage, controller.signal).then((result) => {
      if (result?.kind === "failed") setShown({ status: "failed", failure: result.failure });
      else if (result) navigate(workspace, { replace: true });
    });
    return () => controller.abort();
  }, [hash, navigate, workspace]);

  return (
    <main id="main" className={styles.import} tabIndex={-1}>
      <h1 className="visually-hidden">{t("importShared")}</h1>
      {shown.status === "copying" ? (
        <ShareStatus>{t("importSharedLoading")}</ShareStatus>
      ) : shown.status === "unavailable" ? (
        // The workspace's own notice, with its way to the samples.
        <ShareMessage title={t("storageUnavailableTitle")} summary={t("storageUnavailable")}>
          <LinkButton to={pathFor("samples", locale)}>{t("browseSamples")}</LinkButton>
        </ShareMessage>
      ) : (
        <ShareFailureMessage title={t("importSharedFailedTitle")} failure={shown.failure}>
          <LinkButton to={workspace}>{t("openWorkspace")}</LinkButton>
        </ShareFailureMessage>
      )}
      <ShareScriptMessage />
    </main>
  );
}
