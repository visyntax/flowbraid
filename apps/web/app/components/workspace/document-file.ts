import { documentFileName, documentFileText, type FlowDocument } from "flowbraid";

/**
 * Saves the document as a JSON file through the browser's downloads, in UTF-8 without a byte order
 * mark. `untitled` names the file of a document without a name, as the list does.
 */
export function downloadDocumentFile(doc: FlowDocument, untitled: string): void {
  const url = URL.createObjectURL(new Blob([documentFileText(doc)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = documentFileName(doc.name, untitled);
  link.click();
  // The download reads the file after the click returns; a slow one may still be reading it later.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}
