import type { DocumentComparison, FlowDocument, ValidationIssue } from "flowbraid";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type GroupRef, isGroupRef } from "../graph/canvas-model";
import { useRevealOnCanvas } from "../graph/canvas-reveal";
import { useCanvasSelection } from "../graph/canvas-selection";
import { groupText } from "../graph/group-text";
import { Button } from "../ui/button";
import { CodeView } from "./code-view";
import type { ComparisonSides, ComparisonTarget } from "./comparison-sides";
import { DocumentDrawer } from "./document-drawer";
import { DocumentBody, DocumentHeader, DocumentPanelHead } from "./document-header";
import { documentTitle } from "./document-title";
import { ElementBody, findElement } from "./element-detail";
import { ElementHeader, elementTitle } from "./element-header";
import { FlowSummary } from "./flow-summary";
import { findGroup, GroupActions, GroupBody, GroupHeader } from "./group-detail";
import panelStyles from "./panel.module.css";
import { useShareLink } from "./share-link";
import { ShareLinkButton, ShareNoticeLine } from "./share-link-button";
import type { StoredSnapshot } from "./snapshot-store";
import {
  CompareView,
  compareTargetButtonId,
  compareTitleId,
  type SnapshotActions,
  SnapshotView,
  snapshotsButtonId,
  snapshotsTitleId,
} from "./snapshot-views";

/**
 * Selection-aware content composed inside DocumentDrawer.
 * The panel shows whatever is selected on the canvas: with nothing selected, the document's title,
 * the environment and the point in time it describes and its description, then its notes, links
 * and metadata and the text summary; with a node, an edge, a boundary or a cluster selected, its
 * details. A "View code" button at the end switches the panel to the shown document or element as
 * JSON; in edit mode the document's code view opens the code modal, which edits the whole document
 * as JSON. In the workspace the document's head also has a button that switches the panel to the
 * document's snapshots, and "Copy share link", whose result shows at the top of the document's
 * info. Their back buttons go one step back; another selection or opening the
 * details from the canvas returns to the info. A snapshot's "Compare with current", or another
 * document's "Compare" there, starts the workspace's comparison with it, which the canvas draws:
 * the panel lists it whatever is selected, until its back button lets go of the selection, ends it
 * and returns to the snapshots. Every view puts a head over a body that scrolls: the head holds
 * what the document is and its buttons, or the way back and, in edit mode, a boundary's or a
 * cluster's buttons. The open state belongs to the workspace, so it survives a document change;
 * the change remounts the panel, which leaves the code and snapshots views. Opening the drawer
 * never resizes or moves the graph. Must be rendered inside the canvas's `CanvasProvider`.
 */
export function DocumentPanel({
  doc,
  issues,
  open,
  onOpenChange,
  focusTicket,
  documentEyebrow,
  onExportDocument,
  onEditDocument,
  onEditCode,
  groupActions,
  snapshots,
  comparison,
  revealRequest,
  shareable = false,
}: {
  doc: FlowDocument;
  issues: readonly ValidationIssue[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Incremented each time the details are opened from the canvas; moves focus to the element title. */
  focusTicket: number;
  /** What the shown document is, in the head: an example on the samples page, the user's own
      document in the workspace. */
  documentEyebrow: string;
  /** The workspace: downloads the shown document as a JSON file from the head. */
  onExportDocument?: (() => void) | undefined;
  /** Edit mode: opens the document modal from the head. */
  onEditDocument?: (() => void) | undefined;
  /** Edit mode: opens the code modal from the document's code view. */
  onEditCode?: (() => void) | undefined;
  /** Edit mode: opens the shown boundary's or cluster's modal, or deletes it, from the head. */
  groupActions?:
    | { onEdit: (target: GroupRef) => void; onDelete: (target: GroupRef) => void }
    | undefined;
  /**
   * The workspace: what the snapshots view offers, the shown document's snapshots, its duplicate
   * and the other documents to compare it with, for the snapshots and comparison views.
   */
  snapshots?: SnapshotActions | undefined;
  /**
   * The workspace's comparison of the document with one of its snapshots or another document: what
   * it was started with, its sides, what differs, the comparison's document the canvas draws, and
   * the way to end it.
   */
  comparison?:
    | {
        target: ComparisonTarget;
        sides: ComparisonSides;
        result: DocumentComparison;
        drawn: FlowDocument;
        onEnd: () => void;
      }
    | undefined;
  /**
   * The workspace: a node to bring into sight beside the drawer once the canvas draws it, such as
   * the first node a code save added. A new ticket asks again.
   */
  revealRequest?: { id: string; ticket: number } | undefined;
  /**
   * The workspace: "Copy share link" in the document's head copies the address of the share page
   * with the shown document in it. While comparing, the head is not shown, so it cannot be used.
   */
  shareable?: boolean | undefined;
}) {
  const { t } = useTranslation();
  const share = useShareLink(doc);
  // Detail content requests selection; this panel owns all reads and writes of it.
  const { selection: target, selectionKey, select } = useCanvasSelection();
  const reveal = useRevealOnCanvas();
  const found = target ? findElement(doc, target) : undefined;
  const group = target && isGroupRef(target) ? findGroup(doc, target.kind, target.id) : undefined;
  const panel = useRef<HTMLElement>(null);
  // The info view's body, the part below the head that scrolls.
  const body = useRef<HTMLDivElement>(null);
  const codeTitle = useRef<HTMLHeadingElement>(null);
  const codeButton = useRef<HTMLButtonElement>(null);

  // A node the workspace asks for comes into sight, beside the drawer when it is open. The canvas
  // draws a node a render or so after the document has it, so this tries again for a few frames.
  const revealed = useRef(revealRequest?.ticket);
  useEffect(() => {
    if (!revealRequest || revealRequest.ticket === revealed.current) return;
    revealed.current = revealRequest.ticket;
    const target = { kind: "node", id: revealRequest.id } as const;
    let frame = 0;
    let tries = 0;
    const attempt = () => {
      const coveredFrom = open ? panel.current?.getBoundingClientRect().left : undefined;
      if (reveal(target, coveredFrom) || ++tries > 10) return;
      frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [revealRequest, reveal, open]);

  // The code view belongs to the selection and the canvas request it was opened under, so another
  // selection or opening the details from the canvas shows the info again.
  const [codeFor, setCodeFor] = useState<string | null>(null);
  const codeKey = `${selectionKey}#${focusTicket}`;
  const showCode = codeFor === codeKey;
  // The document's snapshots view belongs to the document's info: it opens with nothing selected,
  // under the canvas request it was opened under, and a new selection or opening the details from
  // the canvas leaves it.
  const [snapshotsFor, setSnapshotsFor] = useState<number | null>(null);

  // Each step into the snapshots view or a comparison moves focus to the heading of the view it
  // opens, and each step back to the button that opened the view it leaves.
  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfter.current;
    if (id === null) return;
    focusAfter.current = null;
    document.getElementById(id)?.focus();
  });
  const showSnapshots = () => {
    focusAfter.current = snapshotsTitleId;
    setSnapshotsFor(focusTicket);
  };
  // A comparison leaves the snapshots view: only its own back button returns there, and ended
  // otherwise, the panel shows what is selected, or the document's info.
  const compare = (snapshot: StoredSnapshot) => {
    focusAfter.current = compareTitleId;
    setSnapshotsFor(null);
    snapshots?.onCompare(snapshot);
  };
  const compareDocument = (id: string) => {
    focusAfter.current = compareTitleId;
    setSnapshotsFor(null);
    snapshots?.onCompareDocument(id);
  };

  // The panel's own buttons move focus with the view: into the code view, which opens at its top,
  // to its heading, back to the info to the button that opened the code.
  const focusAfterSwitch = useRef<"code" | "info" | null>(null);
  useEffect(() => {
    const next = focusAfterSwitch.current;
    focusAfterSwitch.current = null;
    if (next === "code" && showCode) {
      codeTitle.current?.focus({ preventScroll: true });
    } else if (next === "info" && !showCode) {
      codeButton.current?.focus();
    }
  }, [showCode]);

  // A new selection starts at the top of the panel, on its info, and flashes the handle of the
  // closed drawer, so that the change is noticed there; not while comparing, when the panel lists
  // the comparison whatever is selected. Clearing the code view here keeps it from opening again
  // when the selection comes back. Letting go of the selection keeps the snapshots view: the
  // comparison's way back lets go of what was selected while comparing, and the canvas reports a
  // node or an edge let go of a render after the view opens.
  const [flashTicket, setFlashTicket] = useState(0);
  const shownSelection = useRef(selectionKey);
  useEffect(() => {
    if (shownSelection.current === selectionKey) return;
    shownSelection.current = selectionKey;
    setCodeFor(null);
    if (selectionKey) {
      setSnapshotsFor(null);
      if (!open && !comparison) setFlashTicket((ticket) => ticket + 1);
    }
    body.current?.scrollTo({ top: 0 });
  });

  // DocumentDrawer clears inert in its layout effect before this passive effect focuses the
  // element title, or while comparing the selected element's card, or else the comparison's
  // heading. No animation delay is needed in the update that opens the drawer.
  useEffect(() => {
    if (focusTicket === 0) return;
    const element = panel.current;
    (
      element?.querySelector<HTMLElement>('[data-change] button[aria-current="true"]') ??
      element?.querySelector<HTMLElement>(`#element-title, #${compareTitleId}`)
    )?.focus();
  }, [focusTicket]);

  const selected = target && found ? { target, ...found } : null;
  // While comparing, the panel lists the comparison whatever is selected.
  const shown = !comparison && (selected !== null || group !== undefined);

  return (
    <DocumentDrawer
      open={open}
      onOpenChange={onOpenChange}
      toggleLabel={t(shown ? "selectionPanelToggle" : "documentPanelToggle")}
      label={t(shown ? "selectionPanel" : "documentPanel")}
      panelRef={panel}
      flashTicket={flashTicket}
    >
      {comparison ? (
        <CompareView
          eyebrow={t("compareEyebrow", { kind: documentEyebrow })}
          sides={comparison.sides}
          comparison={comparison.result}
          drawn={comparison.drawn}
          selection={target}
          onSelect={(picked) => {
            // The list is how a comparison is gone through, so a picked element under the drawer
            // or out of view comes into sight beside it.
            select(picked);
            reveal(picked, panel.current?.getBoundingClientRect().left);
          }}
          onBack={() => {
            // The snapshots view belongs to the document's info, so the way back lets go of what
            // was selected while comparing.
            focusAfter.current = compareTargetButtonId(comparison.target);
            setSnapshotsFor(focusTicket);
            select(null);
            comparison.onEnd();
          }}
        />
      ) : showCode ? (
        <CodeView
          eyebrow={t("codeEyebrow", {
            kind: selected
              ? t(selected.target.kind === "node" ? "nodeEyebrow" : "edgeEyebrow")
              : group
                ? t(groupText[group.kind].eyebrow)
                : documentEyebrow,
          })}
          title={
            selected
              ? elementTitle(doc, selected.target, selected.element)
              : group
                ? group.group.name
                : documentTitle(doc.name, t("untitledDocument"))
          }
          note={t(shown ? "elementCodeNote" : "codeNote")}
          code={JSON.stringify(selected ? selected.element : (group?.group ?? doc), null, 2)}
          titleRef={codeTitle}
          onBack={() => {
            focusAfterSwitch.current = "info";
            setCodeFor(null);
          }}
          onEdit={shown ? undefined : onEditCode}
        />
      ) : snapshots && snapshotsFor === focusTicket ? (
        <SnapshotView
          eyebrow={t("snapshotsEyebrow", { kind: documentEyebrow })}
          title={documentTitle(doc.name, t("untitledDocument"))}
          snapshots={snapshots}
          onBack={() => {
            focusAfter.current = snapshotsButtonId;
            setSnapshotsFor(null);
          }}
          onCompare={compare}
          onCompareDocument={compareDocument}
        />
      ) : (
        <>
          <div className={panelStyles["panel-head"]}>
            {shown ? (
              <>
                <Button
                  variant="quiet"
                  size="sm"
                  className={panelStyles["panel-back"]}
                  onClick={() => {
                    // The back button disappears with the selection; keep focus in the panel so
                    // that Escape still closes the drawer and Tab continues from here.
                    select(null);
                    panel.current?.focus({ preventScroll: true });
                  }}
                >
                  <span aria-hidden="true">←</span>
                  {t("backToDocument")}
                </Button>
                {group && groupActions ? (
                  <GroupActions
                    kind={group.kind}
                    onEdit={() => groupActions.onEdit({ kind: group.kind, id: group.group.id })}
                    onDelete={() => groupActions.onDelete({ kind: group.kind, id: group.group.id })}
                  />
                ) : null}
              </>
            ) : (
              <DocumentPanelHead
                eyebrow={documentEyebrow}
                onSnapshots={snapshots ? showSnapshots : undefined}
                share={
                  shareable ? (
                    <ShareLinkButton
                      notice={share.notice}
                      onCopy={() => void share.copy()}
                      className={panelStyles["head-action"]}
                    />
                  ) : undefined
                }
                onExport={onExportDocument}
                onEdit={onEditDocument}
              />
            )}
          </div>
          <div ref={body} className={panelStyles["panel-body"]} tabIndex={-1}>
            {shareable && !shown ? <ShareNoticeLine notice={share.notice} /> : null}
            {selected ? (
              <ElementHeader
                doc={doc}
                target={selected.target}
                element={selected.element}
                onSelect={select}
              />
            ) : group ? (
              <GroupHeader doc={doc} kind={group.kind} group={group.group} color={group.color} />
            ) : (
              <DocumentHeader doc={doc} />
            )}
            <div className={panelStyles["panel-view"]}>
              {selected ? (
                <ElementBody
                  doc={doc}
                  target={selected.target}
                  element={selected.element}
                  index={selected.index}
                  issues={issues}
                  onSelect={select}
                />
              ) : group ? (
                <GroupBody
                  doc={doc}
                  kind={group.kind}
                  group={group.group}
                  index={group.index}
                  issues={issues}
                  onSelect={select}
                />
              ) : (
                <>
                  <DocumentBody doc={doc} />
                  <FlowSummary doc={doc} onSelect={select} />
                </>
              )}
              <div className={panelStyles["view-code"]}>
                <Button
                  ref={codeButton}
                  variant="secondary"
                  size="sm"
                  className={panelStyles["view-code-button"]}
                  onClick={() => {
                    focusAfterSwitch.current = "code";
                    setCodeFor(codeKey);
                  }}
                >
                  {t("viewCode")}
                  <span aria-hidden="true">→</span>
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </DocumentDrawer>
  );
}
