import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PinData } from "../lib/pin";

interface PinPreviewProps {
  pin: PinData;
  className?: string;
  expandable?: boolean;
}

export const PinPreview = ({ pin, className, expandable = false }: PinPreviewProps) => {
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const xPct = (pin.x / pin.screenshot_width) * 100;
  const yPct = (pin.y / pin.screenshot_height) * 100;

  const dot = loaded && (
    <div
      className="absolute pointer-events-none"
      style={{
        left: `${xPct}%`,
        top: `${yPct}%`,
        transform: "translate(-50%, -50%)",
      }}
      aria-hidden
    >
      <span className="block h-5 w-5 rounded-full bg-destructive border-2 border-white shadow-md animate-pulse" />
    </div>
  );

  const inner = (
    <>
      <img
        src={pin.screenshot_url}
        alt="Pinned screenshot"
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className="block w-full h-full object-contain"
      />
      {dot}
      {expandable && (
        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/55 text-white text-[10px] px-1.5 py-0.5 backdrop-blur-sm pointer-events-none">
          <Maximize2 className="h-3 w-3" />
          Expand
        </span>
      )}
    </>
  );

  const containerStyle = {
    aspectRatio: `${pin.screenshot_width} / ${pin.screenshot_height}`,
  };

  return (
    <>
      {expandable ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "group relative block w-full overflow-hidden rounded-md border border-border bg-muted cursor-zoom-in transition-shadow hover:shadow-md",
            className
          )}
          style={containerStyle}
          aria-label="Expand screenshot"
        >
          {inner}
        </button>
      ) : (
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-md border border-border bg-muted",
            className
          )}
          style={containerStyle}
        >
          {inner}
        </div>
      )}

      {expandable && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-[90vw] p-0 bg-background overflow-hidden">
            <ExpandedPin pin={pin} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

const ExpandedPin = ({ pin }: { pin: PinData }) => {
  const [loaded, setLoaded] = useState(false);
  const xPct = (pin.x / pin.screenshot_width) * 100;
  const yPct = (pin.y / pin.screenshot_height) * 100;

  return (
    <div className="relative w-full max-h-[85vh] flex items-center justify-center bg-muted">
      <div
        className="relative w-full"
        style={{
          aspectRatio: `${pin.screenshot_width} / ${pin.screenshot_height}`,
          maxHeight: "85vh",
        }}
      >
        <img
          src={pin.screenshot_url}
          alt="Pinned screenshot, expanded"
          onLoad={() => setLoaded(true)}
          className="block w-full h-full object-contain"
        />
        {loaded && (
          <div
            className="absolute pointer-events-none"
            style={{
              left: `${xPct}%`,
              top: `${yPct}%`,
              transform: "translate(-50%, -50%)",
            }}
            aria-hidden
          >
            <span className="block h-7 w-7 rounded-full bg-destructive border-[3px] border-white shadow-lg animate-pulse" />
          </div>
        )}
      </div>
    </div>
  );
};
