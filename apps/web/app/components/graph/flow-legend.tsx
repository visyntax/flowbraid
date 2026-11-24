import { useTranslation } from "react-i18next";
import { ChangeGlyph, WarningGlyph } from "./glyphs";
import { KindGlyph } from "./kind-label";

/** Explains the shape, glyph, text and line encodings of the canvas. Color is never the only cue. */
export function FlowLegend() {
  const { t } = useTranslation();
  return (
    <section className="flow-legend" aria-labelledby="flow-legend-title">
      <h3 id="flow-legend-title">{t("legendTitle")}</h3>
      <ul>
        <li>
          <span className="legend-sample legend-sample--app" aria-hidden="true">
            <KindGlyph kind="app" />
          </span>
          {t("legendApplication")}
        </li>
        <li>
          <span className="legend-sample legend-sample--topic" aria-hidden="true">
            <KindGlyph kind="topic" />
          </span>
          {t("legendTopic")}
        </li>
        <li>
          <span className="legend-sample legend-sample--queue" aria-hidden="true">
            <KindGlyph kind="queue" />
          </span>
          {t("legendQueue")}
        </li>
        <li>
          <span className="legend-sample legend-sample--store" aria-hidden="true">
            <KindGlyph kind="store" />
          </span>
          {t("legendStore")}
        </li>
        <li>
          <span className="legend-sample legend-sample--external" aria-hidden="true" />
          {t("legendExternal")}
        </li>
        <li>
          <span
            className="legend-sample legend-sample--boundary palette--teal"
            aria-hidden="true"
          />
          {t("legendBoundary")}
        </li>
        <li>
          <span
            className="legend-sample legend-sample--cluster palette--olive"
            aria-hidden="true"
          />
          {t("legendCluster")}
        </li>
        <li>
          <span className="legend-sample legend-sample--change-added" aria-hidden="true">
            <ChangeGlyph kind="added" />
          </span>
          {t("legendChangeAdded")}
        </li>
        <li>
          <span className="legend-sample legend-sample--change-removed" aria-hidden="true">
            <ChangeGlyph kind="removed" />
          </span>
          {t("legendChangeRemoved")}
        </li>
        <li>
          <span className="legend-sample legend-sample--change-changed" aria-hidden="true">
            <ChangeGlyph kind="changed" />
          </span>
          {t("legendChangeChanged")}
        </li>
        <li>
          <span className="legend-sample legend-sample--glyph" aria-hidden="true">
            <WarningGlyph count={1} />
          </span>
          {t("legendWarning")}
        </li>
        <li>
          <span className="legend-line" aria-hidden="true" />
          {t("legendFlow")}
        </li>
        <li>
          <span className="legend-line legend-line--influence" aria-hidden="true" />
          {t("legendInfluence")}
        </li>
      </ul>
    </section>
  );
}
