import type { FlowDocument } from "flowbraid";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { NodeCardContent } from "../graph/node-card-content";
import styles from "./flow-example.module.css";
import { Inline } from "./inline";

/**
 * A static, left-to-right drawing of a chain document: nodes in array order with the edge that
 * joins each node to the next between them. Node cards use the canvas node styles.
 */
export function FlowExample({
  doc,
  title,
  label,
  caption,
}: {
  doc: FlowDocument;
  title: string;
  label: string;
  caption: string;
}) {
  const { t } = useTranslation();
  return (
    <figure
      className={styles["guide-figure"]}
      aria-labelledby="flow-example-title"
      aria-describedby="flow-example-caption"
    >
      <figcaption id="flow-example-title" className={styles["guide-figure-title"]}>
        {title}
      </figcaption>
      <ol className={styles["guide-flow"]} aria-label={label}>
        {doc.nodes.map((node, index) => {
          const next = doc.nodes[index + 1];
          const edge = next && doc.edges.find(({ from, to }) => from === node.id && to === next.id);
          return (
            <Fragment key={node.id}>
              <li className={`flow-node flow-node--${node.type}`}>
                <NodeCardContent kind={node.type} name={node.name} platform={node.platform} />
              </li>
              {edge ? (
                <li className={styles["guide-connector"]} aria-label={t(edge.type)}>
                  {edge.type}
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
      <p id="flow-example-caption" className={styles["guide-figure-caption"]}>
        <Inline text={caption} />
      </p>
    </figure>
  );
}
