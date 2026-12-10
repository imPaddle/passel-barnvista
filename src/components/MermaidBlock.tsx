import { useEffect, useId, useState } from "react";
import mermaid from "mermaid";
import { useTheme } from "next-themes";
import { Card } from "@/components/ui/card";

let initialized = false;

/** Renders a Mermaid diagram. Pass the raw mermaid syntax as `source`. */
export const MermaidBlock = ({ source }: { source: string }) => {
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const { theme } = useTheme();
  const rawId = useId();
  // mermaid requires ids that start with a letter
  const id = "mermaid-" + rawId.replace(/:/g, "");

  useEffect(() => {
    if (!initialized) {
      mermaid.initialize({
        startOnLoad: false,
        theme: "neutral",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
        themeVariables: {
          primaryColor: "#eef4e8",
          primaryTextColor: "#16181a",
          primaryBorderColor: "#6a9a4a",
          lineColor: "#6a9a4a",
          secondaryColor: "#e7ecf4",
          tertiaryColor: "#fdf3df",
        },
      });
      initialized = true;
    }

    let cancelled = false;
    mermaid
      .render(id, source)
      .then((result) => {
        if (!cancelled) setSvg(result.svg);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      cancelled = true;
    };
  }, [id, source, theme]);

  if (error) {
    return (
      <pre className="text-xs text-destructive bg-destructive/5 border border-destructive/30 rounded-lg p-4 whitespace-pre-wrap">
        Mermaid error: {error}
        {"\n\n"}
        {source}
      </pre>
    );
  }

  return (
    <Card
      className="my-6 p-4 overflow-x-auto [&_svg]:mx-auto [&_svg]:max-w-full [&_svg]:h-auto"
      // Mermaid returns trusted SVG from our own bundled source
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};
