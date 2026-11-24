import type { GroupKind } from "flowbraid";

/**
 * The interface text that names a boundary or a cluster, by kind, for everything that shows both
 * kinds alike: the panel, the summary, the node modal's field, the group modal and the notices.
 */
export const groupText = {
  boundary: {
    eyebrow: "boundaryEyebrow",
    label: "boundaryLabel",
    listTitle: "boundariesTitle",
    membersTitle: "boundaryMembersTitle",
    noMembers: "noBoundaryMembers",
    members: "boundaryMembers",
    memberOf: "inBoundary",
    none: "noBoundary",
    newOption: "newBoundaryOption",
    newName: "newBoundaryName",
    newHint: "newBoundaryHint",
    nameRequired: "boundaryNameRequired",
    edit: "editBoundary",
    delete: "deleteBoundary",
    deleted: "deletedBoundary",
    idTaken: "boundaryIdTaken",
    idNodesNote: "boundaryIdNodesNote",
  },
  cluster: {
    eyebrow: "clusterEyebrow",
    label: "clusterLabel",
    listTitle: "clustersTitle",
    membersTitle: "clusterMembersTitle",
    noMembers: "noClusterMembers",
    members: "clusterMembers",
    memberOf: "inCluster",
    none: "noCluster",
    newOption: "newClusterOption",
    newName: "newClusterName",
    newHint: "newClusterHint",
    nameRequired: "clusterNameRequired",
    edit: "editCluster",
    delete: "deleteCluster",
    deleted: "deletedCluster",
    idTaken: "clusterIdTaken",
    idNodesNote: "clusterIdNodesNote",
  },
} as const satisfies Record<GroupKind, Record<string, string>>;
