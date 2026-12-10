import html2canvas from "html2canvas";
import { supabase } from "./client";

export interface PinData {
  x: number;
  y: number;
  screenshot_url: string;
  screenshot_width: number;
  screenshot_height: number;
}

const MAX_WIDTH = 1600;

export const captureViewportScreenshot = async (): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> => {
  const canvas = await html2canvas(document.body, {
    width: window.innerWidth,
    height: window.innerHeight,
    x: window.scrollX,
    y: window.scrollY,
    scale: 1,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    ignoreElements: (el) => el.hasAttribute("data-pin-ignore"),
  });

  const scale = canvas.width > MAX_WIDTH ? MAX_WIDTH / canvas.width : 1;
  const finalWidth = Math.round(canvas.width * scale);
  const finalHeight = Math.round(canvas.height * scale);

  const target =
    scale === 1
      ? canvas
      : (() => {
          const c = document.createElement("canvas");
          c.width = finalWidth;
          c.height = finalHeight;
          c.getContext("2d")!.drawImage(canvas, 0, 0, finalWidth, finalHeight);
          return c;
        })();

  const blob = await new Promise<Blob>((resolve, reject) => {
    target.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Screenshot encode failed"))),
      "image/jpeg",
      0.78
    );
  });

  return { blob, width: finalWidth, height: finalHeight };
};

export const uploadPinScreenshot = async (
  projectId: string,
  blob: Blob
): Promise<string> => {
  const path = `${projectId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("feedback-screenshots")
    .upload(path, blob, {
      contentType: "image/jpeg",
      cacheControl: "31536000",
      upsert: false,
    });
  if (error) throw error;

  const { data } = supabase.storage
    .from("feedback-screenshots")
    .getPublicUrl(path);
  return data.publicUrl;
};
