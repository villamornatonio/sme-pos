import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoadingScreen } from "@/components/ui/loading-screen";

describe("loading feedback", () => {
  it("announces route loading and exposes a busy state", () => {
    const html = renderToStaticMarkup(LoadingScreen({ label: "Loading reports..." }));

    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading reports...");
    expect(html).toContain("animate-pulse");
  });
});
