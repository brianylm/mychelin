import { describe, expect, it } from "vitest";
import {
  landingPageBucket,
  refFromSearchParams,
  resolveAcquisition,
  sanitizeRef,
  signupRef,
} from "./acquisition";

const q = (s: string) => new URLSearchParams(s);

describe("sanitizeRef", () => {
  it("lowercases and drops invalid characters", () => {
    expect(sanitizeRef("Reddit-R-Cooking")).toBe("reddit-r-cooking");
    expect(sanitizeRef("a b_c/d<script>")).toBe("abcdscript");
  });
  it("caps at 40 characters", () => {
    expect(sanitizeRef("a".repeat(80))).toHaveLength(40);
  });
  it("returns null for empty or non-string input", () => {
    expect(sanitizeRef("!!!")).toBeNull();
    expect(sanitizeRef("")).toBeNull();
    expect(sanitizeRef(undefined)).toBeNull();
    expect(sanitizeRef(42)).toBeNull();
  });
});

describe("refFromSearchParams", () => {
  it("reads ref", () => expect(refFromSearchParams(q("ref=Post-1"))).toBe("post-1"));
  it("maps utm_source and utm_campaign", () => {
    expect(refFromSearchParams(q("utm_source=reddit"))).toBe("reddit");
    expect(refFromSearchParams(q("utm_source=reddit&utm_campaign=Launch_1"))).toBe("reddit-launch1");
  });
  it("prefers ref over utm", () => {
    expect(refFromSearchParams(q("utm_source=x&ref=y"))).toBe("y");
  });
  it("ignores invalid input", () => {
    expect(refFromSearchParams(q("ref=%21%21"))).toBeNull();
    expect(refFromSearchParams(q("utm_campaign=only"))).toBeNull();
    expect(refFromSearchParams(q(""))).toBeNull();
  });
});

describe("landingPageBucket", () => {
  it("buckets coarse pages", () => {
    expect(landingPageBucket("/")).toBe("home");
    expect(landingPageBucket("/shared/abc")).toBe("shared");
    expect(landingPageBucket("/join/XYZ")).toBe("join");
    expect(landingPageBucket("/login")).toBe("login");
    expect(landingPageBucket("/privacy")).toBe("other");
  });
});

describe("resolveAcquisition", () => {
  it("sets a cookie from the param on first touch", () => {
    const r = resolveAcquisition({ pathname: "/", searchParams: q("ref=abc") });
    expect(r).toEqual({ ref: "abc", newRefCookie: "abc", page: "home" });
  });
  it("first touch wins over a new param", () => {
    const r = resolveAcquisition({ pathname: "/", searchParams: q("ref=new"), existingRefCookie: "old" });
    expect(r.ref).toBe("old");
    expect(r.newRefCookie).toBeNull();
  });
  it("treats an invalid existing cookie as absent", () => {
    const r = resolveAcquisition({ pathname: "/", searchParams: q("ref=new"), existingRefCookie: "$$" });
    expect(r.newRefCookie).toBe("new");
  });
  it("defaults shared pages to share and join links to join", () => {
    expect(resolveAcquisition({ pathname: "/shared/t", searchParams: q("") }).ref).toBe("share");
    expect(resolveAcquisition({ pathname: "/join/c", searchParams: q("") }).ref).toBe("join");
  });
  it("a param beats the share default", () => {
    expect(resolveAcquisition({ pathname: "/shared/t", searchParams: q("ref=reddit") }).ref).toBe("reddit");
  });
  it("an existing cookie beats the share default", () => {
    const r = resolveAcquisition({ pathname: "/shared/t", searchParams: q(""), existingRefCookie: "reddit" });
    expect(r.ref).toBe("reddit");
    expect(r.newRefCookie).toBeNull();
  });
  it("returns no ref on other pages without a param", () => {
    expect(resolveAcquisition({ pathname: "/", searchParams: q("") })).toEqual({
      ref: null,
      newRefCookie: null,
      page: "home",
    });
  });
});

describe("signupRef", () => {
  it("uses the cookie or falls back to direct", () => {
    expect(signupRef("reddit")).toBe("reddit");
    expect(signupRef(undefined)).toBe("direct");
    expect(signupRef("!!")).toBe("direct");
  });
});
