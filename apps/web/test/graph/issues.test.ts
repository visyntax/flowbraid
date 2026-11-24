import { parseDocument, validateDocument, validateStructure } from "flowbraid";
import { createInstance } from "i18next";
import { describe, expect, it } from "vitest";
import { issueText } from "../../app/components/graph/issues";
import { resources } from "../../app/i18n/resources";

type Properties = Record<string, unknown>;

function makeDocument(overrides: Properties = {}): Properties {
  return { format: "flowbraid", version: 1, nodes: [], edges: [], ...overrides };
}

function makeNode(id: string, type = "app", extra: Properties = {}): Properties {
  return { id, type, name: id, ...extra };
}

async function translator(language: "en" | "ko") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return i18n.t;
}

describe("issueText", () => {
  it("translates structure errors with their details", async () => {
    const { issues } = validateStructure(
      makeDocument({
        version: 2,
        nodes: [makeNode("a", "service", { name: undefined }), makeNode("a", "app", { tags: 1 })],
        edges: [{ id: "", from: "a", to: "a", type: "influence" }],
      }),
    );
    const invalidJson = parseDocument("{").issues;
    const all = [...invalidJson, ...issues];
    expect(all.map((issue) => issue.code).toSorted()).toEqual([
      "duplicate-id",
      "empty-value",
      "invalid-json",
      "invalid-type",
      "invalid-value",
      "missing-property",
      "unsupported-version",
    ]);

    const en = await translator("en");
    expect(all.map((issue) => issueText(issue, en))).toEqual(
      expect.arrayContaining([
        "The text is not valid JSON.",
        'The required property "name" is missing.',
        "Must be of type array.",
        'Must be one of "app", "topic", "queue", "store".',
        "Must not be empty.",
        "Version 2 is not supported. Supported versions: 1.",
        'Another node already uses the ID "a".',
      ]),
    );
    const ko = await translator("ko");
    expect(all.map((issue) => issueText(issue, ko))).toEqual(
      expect.arrayContaining([
        "올바른 JSON이 아닙니다.",
        '필수 속성 "name"이(가) 없습니다.',
        "array 타입이어야 합니다.",
        '"app", "topic", "queue", "store" 중 하나여야 합니다.',
        "비어 있을 수 없습니다.",
        "버전 2은(는) 지원하지 않습니다. 지원하는 버전: 1.",
        '다른 노드가 이미 ID "a"을(를) 씁니다.',
      ]),
    );
  });

  it("translates duplicate edge ids and other structure errors", async () => {
    const ko = await translator("ko");
    const duplicate = {
      severity: "error",
      code: "duplicate-id",
      path: ["edges", 1, "id"],
      kind: "edge",
      id: "e",
      message: 'Duplicate edge id "e".',
    } as const;
    expect(issueText(duplicate, ko)).toBe('다른 연결선이 이미 ID "e"을(를) 씁니다.');
    const other = {
      severity: "error",
      code: "invalid",
      path: [],
      message: "Invalid input",
    } as const;
    expect(issueText(other, ko)).toBe("문서 형식에 맞지 않습니다.");
  });

  it("names the kinds at an endpoint pattern's ends", async () => {
    const { issues } = validateDocument(
      makeDocument({
        nodes: [makeNode("a"), makeNode("s", "store")],
        edges: [{ id: "e", from: "a", to: "s", type: "read" }],
      }),
    );
    const [issue] = issues;
    if (!issue) throw new Error("expected an endpoint-pattern warning");
    expect(issueText(issue, await translator("en"))).toBe(
      "A Read relationship usually does not run from Application to Data store. Check the direction or the type.",
    );
    expect(issueText(issue, await translator("ko"))).toBe(
      "출발이 애플리케이션, 도착이 데이터 저장소인 읽기 관계는 드뭅니다. 방향이나 종류를 확인하세요.",
    );
  });

  it("translates the boundary issues", async () => {
    const duplicate = validateStructure(
      makeDocument({
        boundaries: [
          { id: "b", name: "B" },
          { id: "b", name: "C" },
        ],
      }),
    ).issues;
    const { issues } = validateDocument(
      makeDocument({
        nodes: [
          makeNode("a", "app", { boundary: "missing" }),
          makeNode("t", "topic", { boundary: "b" }),
        ],
        boundaries: [{ id: "b", name: "B", color: "blue" }],
      }),
    );
    const all = [...duplicate, ...issues];
    expect(all.map((issue) => issue.code)).toEqual([
      "duplicate-id",
      "unknown-boundary",
      "channel-boundary",
      "unknown-color",
    ]);

    const en = await translator("en");
    expect(all.map((issue) => issueText(issue, en))).toEqual([
      'Another boundary already uses the ID "b".',
      'References the unknown boundary "missing".',
      "Only applications and data stores belong to boundaries.",
      'The color "blue" is not in the palette: teal, purple, olive, pink, green, slate.',
    ]);
    const ko = await translator("ko");
    expect(all.map((issue) => issueText(issue, ko))).toEqual([
      '다른 경계가 이미 ID "b"을(를) 씁니다.',
      '존재하지 않는 경계 "missing"을(를) 참조합니다.',
      "경계에는 애플리케이션과 데이터 저장소만 속합니다.",
      '색 "blue"은(는) 팔레트(teal, purple, olive, pink, green, slate)에 없습니다.',
    ]);
  });

  it("translates the cluster issues", async () => {
    const duplicate = validateStructure(
      makeDocument({
        clusters: [
          { id: "k", name: "K" },
          { id: "k", name: "L" },
        ],
      }),
    ).issues;
    const { issues } = validateDocument(
      makeDocument({
        nodes: [
          makeNode("t", "topic", { cluster: "missing" }),
          makeNode("a", "app", { cluster: "k" }),
        ],
        clusters: [{ id: "k", name: "K", color: "orange" }],
      }),
    );
    const all = [...duplicate, ...issues];
    expect(all.map((issue) => issue.code)).toEqual([
      "duplicate-id",
      "unknown-cluster",
      "non-channel-cluster",
      "unknown-color",
    ]);

    const en = await translator("en");
    expect(all.map((issue) => issueText(issue, en))).toEqual([
      'Another cluster already uses the ID "k".',
      'References the unknown cluster "missing".',
      "Only channels belong to clusters.",
      'The color "orange" is not in the palette: teal, purple, olive, pink, green, slate.',
    ]);
    const ko = await translator("ko");
    expect(all.map((issue) => issueText(issue, ko))).toEqual([
      '다른 클러스터가 이미 ID "k"을(를) 씁니다.',
      '존재하지 않는 클러스터 "missing"을(를) 참조합니다.',
      "클러스터에는 채널만 속합니다.",
      '색 "orange"은(는) 팔레트(teal, purple, olive, pink, green, slate)에 없습니다.',
    ]);
  });
});
