import { describe, expect, it } from "vitest";
import {
  boundAnatomyImageUrl,
  snapWikimediaThumbWidth,
} from "../../../convex/lib/anatomyImageUrl";

describe("snapWikimediaThumbWidth", () => {
  it("snaps non-standard widths down to the largest Wikimedia standard step", () => {
    expect(snapWikimediaThumbWidth(1600)).toBe(1280);
    expect(snapWikimediaThumbWidth(1280)).toBe(1280);
    expect(snapWikimediaThumbWidth(1000)).toBe(960);
    expect(snapWikimediaThumbWidth(10)).toBe(20);
  });
});

describe("boundAnatomyImageUrl", () => {
  it("rewrites commons direct file to a valid Wikimedia thumb step", () => {
    const input =
      "https://upload.wikimedia.org/wikipedia/commons/a/ab/Great_egret.jpg";
    expect(boundAnatomyImageUrl(input, 1600)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Great_egret.jpg/1280px-Great_egret.jpg",
    );
  });

  it("preserves Commons thumbnail_unscaled URLs without forcing an upscaled thumb path", () => {
    const input =
      "https://upload.wikimedia.org/wikipedia/commons/0/0a/Crane.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled";
    expect(boundAnatomyImageUrl(input)).toBe(input);
  });

  it("rewrites existing Wikimedia thumb URLs preserving the file suffix", () => {
    const input =
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Bird.webp/330px-Bird.webp.png";
    expect(boundAnatomyImageUrl(input)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Bird.webp/1280px-Bird.webp.png",
    );
  });

  it("sets a valid Wikimedia width step on Special:FilePath", () => {
    const input =
      "https://commons.wikimedia.org/wiki/Special:FilePath/Foo.jpg";
    expect(boundAnatomyImageUrl(input)).toContain("width=1280");
  });

  it("leaves unrelated hosts alone", () => {
    const input = "https://example.com/bird.jpg";
    expect(boundAnatomyImageUrl(input)).toBe(input);
  });
});
