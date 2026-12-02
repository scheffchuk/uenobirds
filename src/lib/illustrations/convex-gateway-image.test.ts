import { describe, expect, it } from "vitest";
import {
  decodeImageDataUrl,
  extractGatewayImageUrl,
} from "../../../convex/lib/convexGatewayImage";

describe("extractGatewayImageUrl", () => {
  it("extracts OpenRouter/Gemini message.images image_url.url", () => {
    const payload = {
      choices: [
        {
          message: {
            role: "assistant",
            content: "",
            images: [
              {
                type: "image_url",
                image_url: { url: "data:image/png;base64,iVBORw0KGgo=" },
              },
            ],
          },
        },
      ],
    };
    expect(extractGatewayImageUrl(payload)).toBe(
      "data:image/png;base64,iVBORw0KGgo=",
    );
  });

  it("extracts multimodal content part image_url", () => {
    const payload = {
      choices: [
        {
          message: {
            content: [
              { type: "text", text: "Here is your print." },
              {
                type: "image_url",
                image_url: { url: "https://cdn.example/out.png" },
              },
            ],
          },
        },
      ],
    };
    expect(extractGatewayImageUrl(payload)).toBe(
      "https://cdn.example/out.png",
    );
  });

  it("extracts inline data URI from string content", () => {
    const payload = {
      choices: [
        {
          message: {
            content: "![bird](data:image/jpeg;base64,/9j/4AAQ)",
          },
        },
      ],
    };
    expect(extractGatewayImageUrl(payload)).toBe(
      "data:image/jpeg;base64,/9j/4AAQ",
    );
  });

  it("returns null when no image is present", () => {
    expect(
      extractGatewayImageUrl({
        choices: [{ message: { content: "Sorry, cannot do that." } }],
      }),
    ).toBeNull();
  });
});

describe("decodeImageDataUrl", () => {
  it("decodes a base64 image data URI", () => {
    const decoded = decodeImageDataUrl("data:image/png;base64,aGVsbG8=");
    expect(decoded?.contentType).toBe("image/png");
    expect(Buffer.from(decoded!.bytes).toString("utf8")).toBe("hello");
  });

  it("returns null for non-data URLs", () => {
    expect(decodeImageDataUrl("https://example.com/a.png")).toBeNull();
  });
});
