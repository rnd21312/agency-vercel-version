import { describe, expect, it } from "vitest";

import { sanitizeRichText, stripHtml } from "@/lib/sanitize";

/**
 * The sanitiser is the last line of defence between a compromised editor
 * session and every visitor's browser, so the dangerous cases are asserted
 * explicitly rather than assumed from the library's defaults.
 */
describe("sanitizeRichText", () => {
  it("removes script tags and their contents", () => {
    const out = sanitizeRichText('<p>Hello</p><script>alert("x")</script>');
    expect(out).toBe("<p>Hello</p>");
  });

  it("strips event handler attributes", () => {
    const out = sanitizeRichText('<p onclick="steal()">Hi</p>');
    expect(out).not.toContain("onclick");
  });

  it("blocks javascript: links", () => {
    const out = sanitizeRichText('<a href="javascript:alert(1)">click</a>');
    expect(out).not.toContain("javascript:");
  });

  it("blocks protocol-relative links", () => {
    const out = sanitizeRichText('<a href="//evil.example/x">click</a>');
    expect(out).not.toContain("evil.example");
  });

  it("adds noopener noreferrer to target=_blank links", () => {
    const out = sanitizeRichText('<a href="https://example.com" target="_blank">x</a>');
    expect(out).toContain("noopener");
    expect(out).toContain("noreferrer");
  });

  it("keeps the editor's formatting vocabulary", () => {
    const html =
      "<h2>Head</h2><p><strong>b</strong><em>i</em><u>u</u><s>s</s><code>c</code></p>" +
      "<ul><li>a</li></ul><ol><li>b</li></ol><blockquote>q</blockquote>" +
      "<pre><code>code</code></pre><hr /><table><tr><th>h</th><td>d</td></tr></table>";
    const out = sanitizeRichText(html);
    for (const tag of ["h2", "strong", "em", "u", "s", "code", "ul", "ol", "blockquote", "pre", "hr", "table", "th", "td"]) {
      expect(out).toContain(`<${tag}`);
    }
  });

  it("keeps task lists but forces their checkbox to be read-only", () => {
    const out = sanitizeRichText(
      '<ul data-type="taskList"><li data-checked="true"><label><input type="checkbox" checked></label><div><p>Done</p></div></li></ul>',
    );
    expect(out).toContain('data-type="taskList"');
    expect(out).toContain("<input");
    expect(out).toContain("disabled");
    expect(out).toContain("Done");
  });

  it("replaces any non-checkbox input with an inert element", () => {
    const out = sanitizeRichText('<input type="password" name="pw">');
    expect(out).not.toContain("password");
    expect(out).not.toContain("<input");
  });
});

describe("stripHtml", () => {
  it("returns readable text for excerpts and meta descriptions", () => {
    expect(stripHtml("<h2>Title</h2>\n<p>Body   text</p>")).toBe("Title Body text");
  });

  it("drops script content rather than exposing it as text", () => {
    expect(stripHtml("<p>Safe</p><script>alert(1)</script>")).toBe("Safe");
  });
});
