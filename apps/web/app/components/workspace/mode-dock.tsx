import { useReactFlow, useStoreApi, type XYPosition } from "@xyflow/react";
import { type ChannelType, channelTypes, type NodeType } from "flowbraid";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { freeSpot, NODE_HEIGHT, NODE_WIDTH, type RelationTool } from "../graph/canvas-model";
import { kindKey } from "../graph/describe";
import { MIN_CANVAS_WIDTH } from "../graph/graph-canvas";
import { kindShapes } from "../graph/kind-label";
import { keepsEditingKeys } from "../ui/editing-keys";
import styles from "./mode-dock.module.css";
import { relationToolShapes } from "./relation-glyph";

export type DocumentMode = "read" | "edit";

/** The open drawer's width and its handle's, as --drawer-width in workspace-frame.module.css sets them. */
const DRAWER_WIDTH = 352;
const DRAWER_HANDLE_WIDTH = 44;

/**
 * Whether the canvas is shown, that is its box is at least `minWidth` wide, as GraphCanvas's own
 * `minWidth`; a size below the supported one hides the box, which then measures 0px. Undefined
 * until it has been measured: on the server and on the first client render, so the static page
 * has no dock.
 */
export function useCanvasShown(
  canvas: RefObject<HTMLElement | null>,
  minWidth = MIN_CANVAS_WIDTH,
): boolean | undefined {
  const [shown, setShown] = useState<boolean>();
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const update = (width: number) => setShown(width >= minWidth);
    update(target.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) update(entry.contentRect.width);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [canvas, minWidth]);
  return shown;
}

const dragLockKey = "flowbraid-drag-locked";

/**
 * The drag lock: a user setting rather than part of a document, so it is remembered in this
 * browser. It reads as off on the server, on the first client render and when storage is blocked.
 */
export function useDragLock(): [boolean, (locked: boolean) => void] {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    try {
      setLocked(window.localStorage.getItem(dragLockKey) === "true");
    } catch {
      // Without storage the lock starts off and lasts until the page is left.
    }
  }, []);
  const update = useCallback((next: boolean) => {
    setLocked(next);
    try {
      if (next) window.localStorage.setItem(dragLockKey, "true");
      else window.localStorage.removeItem(dragLockKey);
    } catch {
      // The lock still applies to this page when it cannot be remembered.
    }
  }, []);
  return [locked, update];
}

/**
 * Ctrl+Z undoes and Ctrl+Shift+Z redoes (Cmd on a Mac) anywhere in the workspace while `enabled`,
 * that is in edit mode. Reading never changes the document, so read mode leaves the keys alone.
 */
export function useHistoryShortcuts(enabled: boolean, undo: () => void, redo: () => void) {
  useEffect(() => {
    if (!enabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.defaultPrevented) return;
      // The key follows the keyboard layout. A Korean input method reports "ㅋ" for the Z key, so
      // fall back to the physical key when the key is not a Latin letter.
      const z =
        event.key.toLowerCase() === "z" || (event.code === "KeyZ" && !/^[a-z]$/i.test(event.key));
      if (!z || keepsEditingKeys(event.target)) return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled, undo, redo]);
}

/** Dock glyphs in a 16-unit box, drawn with the current color like the graph's glyphs. */
const glyphs = {
  locked: (
    <>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.25" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </>
  ),
  unlocked: (
    <>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.25" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 4.85-.85" />
    </>
  ),
  restore: (
    <>
      <path d="M3.2 6.2A5 5 0 1 1 3 9" />
      <path d="M2.8 2.8v3.6h3.6" />
    </>
  ),
  select: <path d="M4 2.5v10.3l2.9-2.7 1.9 4.2 1.7-.8-1.9-4.1h3.9z" />,
  undo: (
    <>
      <path d="M5.5 3.5 2.5 6.5l3 3" />
      <path d="M2.5 6.5h7a3.5 3.5 0 0 1 0 7H7" />
    </>
  ),
  redo: (
    <>
      <path d="m10.5 3.5 3 3-3 3" />
      <path d="M13.5 6.5h-7a3.5 3.5 0 0 0 0 7H9" />
    </>
  ),
} satisfies Record<string, ReactNode>;

/** A kind's glyph, smaller, with a plus: the node tool adds one. */
function addIcon(type: NodeType): ReactNode {
  return (
    <>
      <g transform="translate(0 3.6) scale(0.78)">{kindShapes[type]}</g>
      <path d="M12.75 1v5.5M10 3.75h5.5" />
    </>
  );
}

function ToolButton({
  label,
  icon,
  title,
  shortcut,
  pressed,
  popup,
  disabled,
  onClick,
}: {
  label: string;
  /** The glyph's shapes in a 16-unit box. */
  icon: ReactNode;
  /** The tooltip; by default the label, with the shortcut's first key. */
  title?: string | undefined;
  /** Keyboard shortcut, in aria-keyshortcuts syntax; its first key is shown in the tooltip. */
  shortcut?: string | undefined;
  pressed?: boolean | undefined;
  /** The dialog a node tool opens at once when pressed by keyboard. */
  popup?: "dialog" | undefined;
  disabled?: boolean | undefined;
  /** `keyboard`: pressed with Enter or Space, which leave no pointer to place anything with. */
  onClick?: ((keyboard: boolean) => void) | undefined;
}) {
  // Unavailable tools stay focusable: a button that disables itself when used, like "Restore
  // layout", would otherwise drop keyboard focus to the page.
  return (
    <button
      type="button"
      className={styles["tool-button"]}
      aria-label={label}
      aria-pressed={pressed}
      aria-haspopup={popup}
      aria-disabled={disabled || undefined}
      aria-keyshortcuts={shortcut}
      title={
        title ??
        (shortcut ? `${label} (${shortcut.split(" ")[0]?.replace("Control", "Ctrl")})` : label)
      }
      // A click from the keyboard counts no presses.
      onClick={disabled || !onClick ? undefined : (event) => onClick(event.detail === 0)}
    >
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
        {icon}
      </svg>
    </button>
  );
}

/**
 * A slot holding variants of one tool, like a drawing toolbar's shape tools: it shows the variant
 * chosen last, whose button uses it, and its ▾ lists them all. Choosing one from the list makes it
 * the shown one and uses it. The list opens above the dock in the top layer, where the canvas box
 * cannot clip it. Escape closes only the list and gives focus back to the ▾; a click elsewhere or
 * a window that changes size closes it too.
 */
function ToolSlot<T extends string>({
  children,
  active,
  label,
  options,
  current,
  onChoose,
}: {
  /** The shown variant's button. */
  children: ReactNode;
  /** The shown variant is in use: the whole slot is drawn pressed. */
  active: boolean;
  /** The name of the ▾ and of its list. */
  label: string;
  options: readonly { id: T; label: string; icon: ReactNode }[];
  current: T;
  onChoose: (id: T, keyboard: boolean) => void;
}) {
  const menuId = useId();
  const slot = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const items = () => [
    ...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []),
  ];
  const close = (focusToggle: boolean) => {
    menu.current?.hidePopover();
    if (focusToggle) toggle.current?.focus();
  };
  // The list is placed where the slot is when it opens. A window that changes size moves the dock
  // away from it, so the list closes then, as the document list's peek does.
  useEffect(() => {
    if (!open) return;
    const hide = () => menu.current?.hidePopover();
    window.addEventListener("resize", hide);
    return () => window.removeEventListener("resize", hide);
  }, [open]);
  return (
    <div
      ref={slot}
      className={[styles.slot, active ? styles["is-active"] : ""].filter(Boolean).join(" ")}
    >
      {children}
      <button
        ref={toggle}
        type="button"
        className={styles["slot-toggle"]}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={label}
        popoverTarget={menuId}
      >
        <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
          <path d="M1.5 3 4 5.5 6.5 3" />
        </svg>
      </button>
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={label}
        className={styles.menu}
        onBeforeToggle={(event) => {
          if (event.newState !== "open" || !slot.current || !menu.current) return;
          const box = slot.current.getBoundingClientRect();
          menu.current.style.left = `${box.left}px`;
          menu.current.style.bottom = `${window.innerHeight - box.top + 8}px`;
        }}
        onToggle={(event) => {
          const opened = event.newState === "open";
          setOpen(opened);
          if (!opened) return;
          const list = items();
          (list.find((item) => item.getAttribute("aria-checked") === "true") ?? list[0])?.focus();
        }}
        onKeyDown={(event) => {
          const list = items();
          const index = list.indexOf(document.activeElement as HTMLButtonElement);
          const moves: Record<string, number> = {
            ArrowDown: index + 1,
            ArrowUp: index - 1,
            Home: 0,
            End: list.length - 1,
          };
          const next = moves[event.key];
          if (next !== undefined) {
            event.preventDefault();
            list[(next + list.length) % list.length]?.focus();
          } else if (event.key === "Escape") {
            // The workspace's Escape, which would leave the tool in use, sees the key as handled.
            event.preventDefault();
            close(true);
          } else if (event.key === "Tab") {
            close(false);
          }
        }}
      >
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="menuitemradio"
            aria-checked={option.id === current}
            tabIndex={-1}
            className={styles["menu-item"]}
            onClick={(event) => {
              const keyboard = event.detail === 0;
              close(keyboard);
              onChoose(option.id, keyboard);
            }}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              {option.icon}
            </svg>
            {option.label}
            <svg
              className={styles.check}
              viewBox="0 0 16 16"
              width="14"
              height="14"
              aria-hidden="true"
            >
              <path d="m3.5 8.5 3 3 6-7" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * A tool of the edit dock that stays pressed while in use: a relationship tool, or a node tool
 * placing a node of its type.
 */
export type EditTool = RelationTool | NodeType;

/** The mode switch and the edit tools' state. */
export type DockModes = {
  mode: DocumentMode;
  onModeChange: (mode: DocumentMode) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Asks for a node of `type` with its top-left corner at `position`, in canvas coordinates. */
  onAddNode: (type: NodeType, position: XYPosition) => void;
  /** The tool in use, or null while the select tool is. */
  tool: EditTool | null;
  onToolChange: (tool: EditTool | null) => void;
  /** The channel tool the dock shows: the one chosen last. */
  channelType: ChannelType;
  onChannelTypeChange: (type: ChannelType) => void;
  /** The request or influence tool the dock shows: the one chosen last. */
  nonFlowTool: NonFlowTool;
  onNonFlowToolChange: (tool: NonFlowTool) => void;
};

const addKeys = {
  app: "addApp",
  topic: "addTopic",
  queue: "addQueue",
  store: "addStore",
} as const satisfies Record<NodeType, string>;

/**
 * The node tools: the application tool, the topic and queue tools in one slot, and the data store
 * tool. Pressed with a pointer, a tool stays pressed while a ghost of the node follows the pointer
 * over the canvas, where a click places the node (graph-canvas.tsx). Pressed by keyboard, with no
 * pointer to place it with, it places the node in the middle of the part of the canvas the drawer
 * leaves uncovered, moved aside when a node is already there. Either way the node modal asks for
 * the rest. Must be rendered inside the canvas's `CanvasProvider`.
 */
function NodeTools({ drawerOpen, modes }: { drawerOpen: boolean; modes: DockModes }) {
  const { t } = useTranslation();
  const flow = useReactFlow();
  const store = useStoreApi();
  const addInMiddle = (type: NodeType) => {
    const canvas = store.getState().domNode?.getBoundingClientRect();
    if (!canvas) return;
    const covered = drawerOpen ? Math.min(DRAWER_WIDTH, canvas.width - DRAWER_HANDLE_WIDTH) : 0;
    const middle = flow.screenToFlowPosition({
      x: canvas.left + (canvas.width - covered) / 2,
      y: canvas.top + canvas.height / 2,
    });
    const size = { width: NODE_WIDTH, height: NODE_HEIGHT };
    const boxes = flow.getNodes().map((node) => ({
      x: node.position.x,
      y: node.position.y,
      width: node.measured?.width ?? NODE_WIDTH,
      height: node.measured?.height ?? NODE_HEIGHT,
    }));
    modes.onAddNode(
      type,
      freeSpot({ x: middle.x - size.width / 2, y: middle.y - size.height / 2 }, size, boxes),
    );
  };
  // Pressing the tool in use again puts the select tool back; choosing it from a list keeps it.
  const use = (type: NodeType, keyboard: boolean, toggles: boolean) => {
    if (keyboard) addInMiddle(type);
    else modes.onToolChange(toggles && modes.tool === type ? null : type);
  };
  const button = (type: NodeType) => {
    const label = t(addKeys[type]);
    return (
      <ToolButton
        label={label}
        icon={addIcon(type)}
        title={t("nodeToolTitle", { label })}
        pressed={modes.tool === type}
        popup="dialog"
        onClick={(keyboard) => use(type, keyboard, true)}
      />
    );
  };
  return (
    <>
      {button("app")}
      <ToolSlot
        active={modes.tool === modes.channelType}
        label={t("channelTools")}
        options={channelTypes.map((type) => ({
          id: type,
          label: t(kindKey(type)),
          icon: kindShapes[type],
        }))}
        current={modes.channelType}
        onChoose={(type, keyboard) => {
          modes.onChannelTypeChange(type);
          use(type, keyboard, false);
        }}
      >
        {button(modes.channelType)}
      </ToolSlot>
      {button("store")}
    </>
  );
}

/** The relationship tools besides flow, which share a slot of the dock. */
const nonFlowTools = ["request", "influence"] as const satisfies readonly RelationTool[];
export type NonFlowTool = (typeof nonFlowTools)[number];

const relationHints = {
  flow: "relationToolFlow",
  request: "relationToolRequest",
  influence: "relationToolInfluence",
} as const satisfies Record<RelationTool, string>;

/**
 * The relationship tools: flow, whose type the two nodes it connects decide, then request and
 * influence in one slot. Like the node tools they stay pressed while in use; pressing the one in
 * use again puts the select tool back.
 */
function RelationTools({ modes }: { modes: DockModes }) {
  const { t } = useTranslation();
  const button = (kind: RelationTool) => {
    const label = t("relationTool", { kind: t(kind) });
    return (
      <ToolButton
        label={label}
        icon={relationToolShapes[kind]}
        title={`${label}: ${t(relationHints[kind])}`}
        pressed={modes.tool === kind}
        onClick={() => modes.onToolChange(modes.tool === kind ? null : kind)}
      />
    );
  };
  return (
    <>
      {button("flow")}
      <ToolSlot
        active={modes.tool === modes.nonFlowTool}
        label={t("requestInfluenceTools")}
        options={nonFlowTools.map((kind) => ({
          id: kind,
          label: t(kind),
          icon: relationToolShapes[kind],
        }))}
        current={modes.nonFlowTool}
        onChoose={(kind) => {
          modes.onNonFlowToolChange(kind);
          modes.onToolChange(kind);
        }}
      >
        {button(modes.nonFlowTool)}
      </ToolSlot>
    </>
  );
}

/**
 * The dock floating at the bottom of the canvas: the mode switch and the tools of the current
 * mode. It stays centered on the part of the canvas the drawer leaves uncovered, moving along with
 * the drawer, and lies over the drawer where that part is too narrow for it. It is shown wherever
 * the canvas is.
 */
export function ModeDock({
  modes,
  drawerOpen,
  dragLocked,
  onDragLockedChange,
  canRestore,
  onRestore,
  children,
}: {
  /** Without modes the dock offers the reading tools only, as on the read-only samples page. */
  modes?: DockModes | undefined;
  drawerOpen: boolean;
  dragLocked: boolean;
  onDragLockedChange: (locked: boolean) => void;
  /** Some node was moved in read mode and can be put back where the document places it. */
  canRestore: boolean;
  onRestore: () => void;
  /** Shown right above the dock and moving with it, such as the undo notice after a deletion. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={[styles["dock-area"], drawerOpen ? styles["is-shifted"] : ""]
        .filter(Boolean)
        .join(" ")}
      data-above-drawer
    >
      {children}
      <fieldset className={styles.dock} aria-label={t("canvasTools")}>
        {modes ? (
          <>
            <fieldset className={styles["mode-switch"]} aria-label={t("documentMode")}>
              {(["read", "edit"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={styles["mode-button"]}
                  aria-pressed={modes.mode === value}
                  onClick={() => modes.onModeChange(value)}
                >
                  {t(value === "read" ? "readMode" : "editMode")}
                </button>
              ))}
            </fieldset>
            <span className={styles.separator} aria-hidden="true" />
          </>
        ) : null}
        {modes?.mode !== "edit" ? (
          <>
            <ToolButton
              label={t("lockDragging")}
              icon={glyphs[dragLocked ? "locked" : "unlocked"]}
              pressed={dragLocked}
              onClick={() => onDragLockedChange(!dragLocked)}
            />
            <ToolButton
              label={t("restoreLayout")}
              icon={glyphs.restore}
              disabled={!canRestore}
              onClick={onRestore}
            />
          </>
        ) : (
          <>
            {/* Select, then the nodes, then the relationships that connect them. */}
            <ToolButton
              label={t("selectTool")}
              icon={glyphs.select}
              pressed={modes.tool === null}
              onClick={() => modes.onToolChange(null)}
            />
            <span className={styles.separator} aria-hidden="true" />
            <NodeTools drawerOpen={drawerOpen} modes={modes} />
            <span className={styles.separator} aria-hidden="true" />
            <RelationTools modes={modes} />
            <span className={styles.separator} aria-hidden="true" />
            <ToolButton
              label={t("undo")}
              icon={glyphs.undo}
              shortcut="Control+Z Meta+Z"
              disabled={!modes.canUndo}
              onClick={modes.onUndo}
            />
            <ToolButton
              label={t("redo")}
              icon={glyphs.redo}
              shortcut="Control+Shift+Z Meta+Shift+Z"
              disabled={!modes.canRedo}
              onClick={modes.onRedo}
            />
          </>
        )}
      </fieldset>
    </div>
  );
}
