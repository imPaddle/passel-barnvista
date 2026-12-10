import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import {
  captureViewportScreenshot,
  uploadPinScreenshot,
  type PinData,
} from "../lib/pin";

interface PinOverlayProps {
  onCancel: () => void;
  onPinned: (data: PinData) => void;
}

type Phase = "aiming" | "capturing" | "error";

export const PinOverlay = ({ onCancel, onPinned }: PinOverlayProps) => {
  const { data: project } = useFeedbackProject();
  const [phase, setPhase] = useState<Phase>("aiming");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const handleClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== "aiming" || !project) return;
    const x = e.clientX;
    const y = e.clientY;
    setPhase("capturing");
    setError(null);
    try {
      // Yield a frame so the overlay's `data-pin-ignore` lets html2canvas
      // skip it and we don't draw the crosshair into the screenshot.
      await new Promise((r) => requestAnimationFrame(r));
      const { blob, width, height } = await captureViewportScreenshot();
      const screenshot_url = await uploadPinScreenshot(project.id, blob);
      onPinned({
        x: Math.round((x / window.innerWidth) * width),
        y: Math.round((y / window.innerHeight) * height),
        screenshot_url,
        screenshot_width: width,
        screenshot_height: height,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Capture failed");
      setPhase("error");
    }
  };

  return (
    <div
      data-pin-ignore
      onClick={handleClick}
      className={cn(
        "fixed inset-0 z-[60]",
        phase === "aiming" ? "cursor-crosshair bg-black/5" : "cursor-default bg-black/35"
      )}
    >
      <div
        data-pin-ignore
        className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2 rounded-full bg-foreground text-background text-sm shadow-lg"
      >
        {phase === "aiming" && (
          <>
            <span>Click anywhere on the page to pin an issue</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              className="opacity-80 hover:opacity-100"
              aria-label="Cancel pin"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="text-xs opacity-60">Esc</span>
          </>
        )}
        {phase === "capturing" && (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Capturing screenshot...</span>
          </>
        )}
        {phase === "error" && (
          <>
            <span className="text-destructive">{error ?? "Something went wrong"}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              className="underline"
            >
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
};
