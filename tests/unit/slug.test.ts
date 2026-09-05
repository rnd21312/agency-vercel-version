import { describe, expect, it } from "vitest";

import {
  countContent,
  extractHashtags,
  hashtagLabel,
  normalizeHashtag,
  readingMinutes,
  slugify,
  uniqueSlug,
} from "@/lib/slug";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Sahra, Reimagined")).toBe("sahra-reimagined");
    expect(slugify("  Finance  with   a Pulse  ")).toBe("finance-with-a-pulse");
  });

  it("strips punctuation without leaving separators", () => {
    expect(slugify("Brand & Identity!")).toBe("brand-identity");
    expect(slugify("---hello---")).toBe("hello");
    expect(slugify("a/b\\c")).toBe("a-b-c");
  });

  it("keeps Arabic rather than mangling it into ASCII", () => {
    expect(slugify("إعادة تخيّل صحراء")).toBe("إعادة-تخيّل-صحراء");
  });

  it("returns empty string for input with no letters or digits", () => {
    expect(slugify("!!!")).toBe("");
    expect(slugify("")).toBe("");
  });
});

describe("normalizeHashtag", () => {
  it("collapses capitalisation, spacing and punctuation to one key", () => {
    const variants = ["#Brand Identity", "#brand-identity", "#BRANDIDENTITY", "brand identity", "#Brand_Identity"];
    const keys = new Set(variants.map(normalizeHashtag));
    expect(keys.size).toBe(1);
    expect([...keys][0]).toBe("brandidentity");
  });

  it("strips repeated leading hashes", () => {
    expect(normalizeHashtag("##motion")).toBe("motion");
  });

  it("handles Arabic hashtags", () => {
    expect(normalizeHashtag("#الهوية البصرية")).toBe("الهويةالبصرية");
  });

  it("returns empty for a bare hash", () => {
    expect(normalizeHashtag("#")).toBe("");
    expect(normalizeHashtag("   ")).toBe("");
  });
});

describe("hashtagLabel", () => {
  it("preserves the author's capitalisation", () => {
    expect(hashtagLabel("#BrandIdentity")).toBe("BrandIdentity");
    expect(hashtagLabel("#Brand Identity")).toBe("BrandIdentity");
  });
});

describe("extractHashtags", () => {
  it("finds every hashtag in a body of text", () => {
    const found = extractHashtags("Loved this #branding and the #Motion work.");
    expect(found.map((h) => h.slug)).toEqual(["branding", "motion"]);
  });

  it("deduplicates case variants, keeping the first label seen", () => {
    const found = extractHashtags("#Design and #design and #DESIGN");
    expect(found).toHaveLength(1);
    expect(found[0]).toEqual({ slug: "design", label: "Design" });
  });

  it("returns nothing when there are no hashtags", () => {
    expect(extractHashtags("plain text, no tags")).toEqual([]);
  });
});

describe("uniqueSlug", () => {
  it("returns the base when it is free", () => {
    expect(uniqueSlug("sahra", ["other"])).toBe("sahra");
  });

  it("suffixes until free", () => {
    expect(uniqueSlug("sahra", ["sahra"])).toBe("sahra-2");
    expect(uniqueSlug("sahra", ["sahra", "sahra-2", "sahra-3"])).toBe("sahra-4");
  });

  it("falls back to `untitled` for an empty base", () => {
    expect(uniqueSlug("", [])).toBe("untitled");
  });
});

describe("readingMinutes", () => {
  it("is at least one minute", () => {
    expect(readingMinutes("<p>short</p>")).toBe(1);
  });

  it("ignores markup, script and style when counting", () => {
    const words = Array.from({ length: 400 }, () => "word").join(" ");
    const html = `<style>.a{color:red}</style><script>var x=1;</script><p>${words}</p>`;
    expect(readingMinutes(html)).toBe(2);
  });

  it("counts Arabic words", () => {
    const words = Array.from({ length: 200 }, () => "كلمة").join(" ");
    expect(readingMinutes(`<p>${words}</p>`)).toBe(1);
  });
});

describe("countContent", () => {
  it("counts words and characters without markup", () => {
    const result = countContent("<p>one two three</p>");
    expect(result.words).toBe(3);
    expect(result.characters).toBe("one two three".length);
  });
});
