import { Fragment } from "react";

/**
 * Channel and data store names are dotted identifiers set in a narrow card. A break opportunity
 * after each dot lets the two-line clamp wrap between segments first; a segment longer than the
 * line still breaks inside (the card's `overflow-wrap: anywhere`). Kept apart from the node
 * component so that the guide page can use it without loading React Flow.
 */
export function BreakableName({ name }: { name: string }) {
  const at = name.indexOf(".");
  if (at < 0 || at === name.length - 1) return <Fragment>{name}</Fragment>;
  return (
    <Fragment>
      {name.slice(0, at + 1)}
      <wbr />
      <BreakableName name={name.slice(at + 1)} />
    </Fragment>
  );
}
