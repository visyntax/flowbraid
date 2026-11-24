import type { NodeType } from "flowbraid";
import { BreakableName } from "./breakable-name";
import type { GroupMark } from "./canvas-model";
import { CardKind } from "./kind-label";

/**
 * Shared card text; the caller owns the outer card, its states, the warning glyph and the
 * external band. A channel in a cluster names it last, after a square in its color; the card's
 * accessible name says it in words.
 */
export function NodeCardContent({
  kind,
  name,
  platform,
  cluster,
}: {
  kind: NodeType;
  name: string;
  platform?: string | undefined;
  cluster?: GroupMark | undefined;
}) {
  return (
    <>
      <span className="node-kind">
        <CardKind kind={kind} platform={platform} />
      </span>
      <strong className="node-name">{kind === "app" ? name : <BreakableName name={name} />}</strong>
      {cluster ? (
        <span className={`node-cluster palette--${cluster.color}`}>
          <span className="node-cluster-name">{cluster.name}</span>
        </span>
      ) : null}
    </>
  );
}
