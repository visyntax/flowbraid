import type { FlowDocument } from "./document";
import { type DocumentFileFailure, readDocumentFile } from "./document-file";

/** The longest value a link carries, in characters: the part after `deflate=` or `json=`. */
export const LINK_VALUE_MAX_CHARS = 256 * 1024;

/**
 * The largest JSON text a compressed link unpacks to, and a made link packs, in UTF-8 bytes. A
 * `json=` value cannot hold this much within `LINK_VALUE_MAX_CHARS`.
 */
export const LINK_TEXT_MAX_BYTES = 8 * 1024 * 1024;

const compressedName = "deflate=";
const plainName = "json=";

/** Why a link's value gives no text to read as a document. */
export type DocumentLinkFailure =
  /** The base64url, the compression, the percent-encoding or the UTF-8 does not decode. */
  | { kind: "broken" }
  /** The value is longer than `LINK_VALUE_MAX_CHARS`. */
  | { kind: "too-long" }
  /** The compressed value unpacks to more than `LINK_TEXT_MAX_BYTES`. */
  | { kind: "too-large" }
  /** The browser has no `DecompressionStream` to unpack a `deflate=` value with. */
  | { kind: "unsupported-browser" };

export type DocumentLinkResult =
  | { document: FlowDocument; failure: undefined }
  | { document: undefined; failure: DocumentLinkFailure | DocumentFileFailure };

/** A link made for a document, or why it is not made. */
export type MadeDocumentLink =
  /** The address's part from `#`, to put after a page's path. */
  | { kind: "made"; hash: string }
  /**
   * The document's JSON is over `LINK_TEXT_MAX_BYTES` (`size`), or its compressed value over
   * `LINK_VALUE_MAX_CHARS` (`length`): a link the reader would refuse.
   */
  | { kind: "too-large"; limit: "size" | "length" }
  /** The browser has no `CompressionStream`. */
  | { kind: "unsupported-browser" };

/** The bytes of a base64url value, which may end in up to two `=`; `undefined` if it is not one. */
function base64UrlBytes(value: string): Uint8Array<ArrayBuffer> | undefined {
  const digits = value.replace(/={1,2}$/, "");
  if (!/^[A-Za-z0-9_-]*$/.test(digits)) return undefined;
  let binary: string;
  try {
    binary = atob(digits.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    // A length that leaves 1 when divided by 4.
    return undefined;
  }
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The text a `json=` value holds. */
function plainText(value: string): string | DocumentLinkFailure {
  try {
    return decodeURIComponent(value);
  } catch {
    return { kind: "broken" };
  }
}

/** The text a `deflate=` value unpacks to. Unpacking stops once it passes the size limit. */
async function unpackedText(value: string): Promise<string | DocumentLinkFailure> {
  const bytes = base64UrlBytes(value);
  if (!bytes) return { kind: "broken" };
  if (typeof DecompressionStream !== "function") return { kind: "unsupported-browser" };
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"))
    .getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (let read = await reader.read(); !read.done; read = await reader.read()) {
      size += read.value.byteLength;
      if (size > LINK_TEXT_MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { kind: "too-large" };
      }
      text += decoder.decode(read.value, { stream: true });
    }
    return text + decoder.decode();
  } catch {
    // The stream and the decoder throw on what does not decode.
    return { kind: "broken" };
  }
}

/**
 * Reads the document a link carries in the address's part from `#`, as `location.hash` gives it:
 * `#deflate=` and the document's JSON compressed (zlib) in base64url, or `#json=` and the JSON
 * percent-encoded. Anything else is no link, and the result is `undefined`. A value longer than
 * `LINK_VALUE_MAX_CHARS` is not decoded. The text a value holds is taken or refused as a file's
 * (`readDocumentFile`), so the document keeps its properties' order.
 */
export async function readDocumentLink(hash: string): Promise<DocumentLinkResult | undefined> {
  const fragment = hash.replace(/^#/, "");
  const compressed = fragment.startsWith(compressedName);
  if (!compressed && !fragment.startsWith(plainName)) return undefined;
  const value = fragment.slice((compressed ? compressedName : plainName).length);
  if (value.length > LINK_VALUE_MAX_CHARS) {
    return { document: undefined, failure: { kind: "too-long" } };
  }
  const text = compressed ? await unpackedText(value) : plainText(value);
  if (typeof text !== "string") return { document: undefined, failure: text };
  return readDocumentFile(text);
}

/**
 * Makes the address's part from `#` that carries the document: `#deflate=` and its JSON, without
 * indentation, compressed (zlib) in base64url without padding. A link `readDocumentLink` would
 * refuse for its size is not made.
 */
export async function makeDocumentLink(doc: FlowDocument): Promise<MadeDocumentLink> {
  const bytes = new TextEncoder().encode(JSON.stringify(doc));
  if (bytes.byteLength > LINK_TEXT_MAX_BYTES) return { kind: "too-large", limit: "size" };
  if (typeof CompressionStream !== "function") return { kind: "unsupported-browser" };
  const packed = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  const value = base64Url(new Uint8Array(await new Response(packed).arrayBuffer()));
  if (value.length > LINK_VALUE_MAX_CHARS) return { kind: "too-large", limit: "length" };
  return { kind: "made", hash: `#${compressedName}${value}` };
}
