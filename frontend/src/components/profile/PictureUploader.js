"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // the server enforces the same 5 MB (api-contract.md)
const NETWORK_TEXT = "Could not reach the server. Check your connection and try again.";

function initials(name) {
  const letters = (name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase());
  return letters.join("") || "?";
}

// The avatar circle + "Upload Photo" button of the profile (UC-03).
// Flow: ask our API for a presigned URL, send the file straight to Cloudflare R2 (not through our server),
// then tell the parent the object key. Nothing is stored until the page saves the profile with that key.
//   name        used for the initials when there is no picture
//   currentUrl  the signed download URL from GET /api/profile/me (or null)
//   onChange    called with the new key after an upload, or null when the picture is removed
export default function PictureUploader({ name, currentUrl, onChange, error }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null); // local blob: URL of the file just uploaded
  const [removed, setRemoved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState(null);

  // A blob: URL keeps the file in memory until it is revoked. The cleanup runs when the preview is
  // replaced or cleared and when the component unmounts, so no old preview is left behind.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const shown = preview || (removed ? null : currentUrl);

  async function onPick(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again after an error
    if (!file) return;
    setProblem(null);
    if (!TYPES.includes(file.type)) return setProblem("Choose a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return setProblem("The picture must be 5 MB or smaller.");
    if (file.size === 0) return setProblem("That file is empty.");

    setUploading(true);
    try {
      const { uploadUrl, key } = await apiFetch("/profile/picture-upload-url", {
        method: "POST",
        body: { contentType: file.type, sizeBytes: file.size },
      });
      // Straight to R2: no cookies, and the Content-Type must match the one that was signed.
      const res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!res.ok) {
        console.error("R2 refused the picture upload", res.status);
        setProblem("The upload was refused. Please try again.");
        return;
      }
      setPreview(URL.createObjectURL(file));
      setRemoved(false);
      onChange(key);
    } catch (err) {
      if (err instanceof ApiError) {
        console.error("Picture upload URL failed", err.code, err.message);
        setProblem(err.fields?.contentType || err.fields?.sizeBytes || err.message);
      } else {
        // A failed fetch to R2 (for example a missing CORS rule on the bucket) lands here too.
        console.error("Picture upload failed", err);
        setProblem(NETWORK_TEXT);
      }
    } finally {
      setUploading(false);
    }
  }

  function remove() {
    setPreview(null);
    setRemoved(true);
    setProblem(null);
    onChange(null);
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL or a local blob, not suited to next/image
        <img src={shown} alt="Your profile picture" className="h-20 w-20 flex-none rounded-full object-cover" />
      ) : (
        <div aria-hidden="true" className="flex h-20 w-20 flex-none items-center justify-center rounded-full bg-navy text-[28px] font-bold text-white">
          {initials(name)}
        </div>
      )}

      <input ref={inputRef} type="file" accept={TYPES.join(",")} onChange={onPick} className="hidden" aria-label="Choose a profile picture" />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="inline-flex h-[38px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-control border border-line-strong bg-surface px-4 text-sm font-semibold text-navy disabled:cursor-not-allowed disabled:text-slate-400"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
        {uploading ? "Uploading…" : shown ? "Change Photo" : "Upload Photo"}
      </button>
      {shown && !uploading && (
        <button type="button" onClick={remove} className="cursor-pointer text-[13px] font-semibold text-slate-500 hover:text-navy">
          Remove photo
        </button>
      )}
      <span className="text-xs text-slate-500">Optional · JPG, PNG or WebP up to 5 MB</span>
      {(problem || error) && (
        <span role="alert" className="max-w-[220px] text-center text-[13px] text-danger">
          {problem || error}
        </span>
      )}
    </div>
  );
}
