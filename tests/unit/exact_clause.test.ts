import { expect, it } from "vitest";
import { ExactTermMatcher } from "../../packages/retrieval/src/exact_matcher";
import type { DocumentChunk } from "../../packages/retrieval/src/chunker";

it("matches whole clause identifiers, not numbered prefixes", () => {
  const make = (id: string, headingContext: string): DocumentChunk => ({
    id, headingContext, text: "Example text.", documentVersionId: "version",
    chunkIndex: 0, canonicalStart: 0, canonicalEnd: 13, blockIds: [],
  });
  const exact = new ExactTermMatcher();
  exact.index([
    make("whole", "SECTION   4.1."),
    make("sibling", "Section 4.10"),
    make("child", "Section 4.1(a)"),
    make("false-word", "Subsection 4.1"),
    { ...make("inline", ""), text: "Read section 4.1 before sending notice." },
  ]);
  expect(exact.search("What does Section 4.1 say?").map((r) => r.chunkId)).toEqual(["whole", "inline"]);
  expect(exact.search("Section 4.1(a)").map((r) => r.chunkId)).toEqual(["child"]);
  expect(exact.search("Section 4.10").map((r) => r.chunkId)).toEqual(["sibling"]);
});
