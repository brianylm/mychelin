"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, Images, RefreshCw, X } from "lucide-react";

export interface QuickAddAction {
  label: string;
  icon: ReactNode;
  onClick: () => void;
}

interface QuickAddSheetProps {
  onClose: () => void;
  // A photo taken here or picked from the gallery: it opens straight on the plate step.
  onPhoto: (file: File) => void;
  // The other ways to add a recipe (link, write or paste, talk it through, ask).
  actions: QuickAddAction[];
}

type CameraState = "starting" | "live" | "unavailable";

// Tap + and the camera is already running: one more tap takes the photo
// (B, 2027-01-03). When the browser cannot open the camera, the phone's own
// camera app opens from "Take a photo" instead.
export function QuickAddSheet({ onClose, onPhoto, actions }: QuickAddSheetProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [state, setState] = useState<CameraState>("starting");

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      stop();
      setState("starting");
      if (!navigator.mediaDevices?.getUserMedia) {
        setState("unavailable");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1600 }, height: { ideal: 1600 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setState("live");
      } catch {
        if (!cancelled) setState("unavailable");
      }
    }
    void start();
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing, stop]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shoot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // Square crop from the centre, matching the round viewfinder.
    const side = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, side, side);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stop();
        onPhoto(new File([blob], "dish.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9
    );
  };

  const pick = (file: File | undefined) => {
    if (!file) return;
    stop();
    onPhoto(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Add a recipe">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ui-scrim" onClick={onClose} />
      <div className="relative rounded-t-[2rem] bg-ui-night px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 text-ui-night-text shadow-ui-overlay">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ui-night-line" aria-hidden="true" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Add a recipe</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ui-night-muted hover:bg-ui-night-raised hover:text-ui-action-text"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[18rem] overflow-hidden rounded-full bg-ui-night-raised">
          <video
            ref={videoRef}
            playsInline
            muted
            aria-label="Camera"
            className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""} ${state === "live" ? "" : "invisible"}`}
          />
          {state !== "live" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
              {state === "starting" ? (
                <p className="text-sm text-ui-night-muted">Opening the camera…</p>
              ) : (
                <>
                  <p className="text-sm text-ui-night-muted">The camera can’t open here. Use your phone’s camera instead.</p>
                  <button
                    type="button"
                    onClick={() => captureRef.current?.click()}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-ui-action-text px-5 text-sm font-semibold text-ui-night"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Take a photo
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="mx-auto mt-5 flex max-w-[18rem] items-center justify-between">
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            aria-label="Choose from your photos"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-night-raised text-ui-action-text hover:bg-ui-night-line"
          >
            <Images className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={state === "live" ? shoot : () => captureRef.current?.click()}
            aria-label="Take photo"
            className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border-4 border-ui-action-text p-1 transition-transform active:scale-95"
          >
            <span className="block h-full w-full rounded-full bg-ui-action-text" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFacing((current) => (current === "environment" ? "user" : "environment"))}
            aria-label="Switch camera"
            disabled={state !== "live"}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-night-raised text-ui-action-text hover:bg-ui-night-line disabled:opacity-40"
          >
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-ui-night-muted">Or start another way</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => {
                stop();
                action.onClick();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ui-night-raised px-4 text-sm font-medium text-ui-action-text hover:bg-ui-night-line"
            >
              {action.icon}
              {action.label}
            </button>
          ))}
        </div>

        <input ref={galleryRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => pick(event.target.files?.[0])} />
        <input ref={captureRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => pick(event.target.files?.[0])} />
      </div>
    </div>
  );
}
