"use client";

import { FileInputDropzone } from "@ui-sdk/react/file-input";

export function DropOverlay() {
  return (
    <FileInputDropzone
      target="document"
      pasteTarget="document"
      className="pointer-events-none fixed inset-0 z-50 grid bg-bg/90 p-3 opacity-0 transition-opacity duration-150 ease-out data-dragging:opacity-100 motion-reduce:transition-none"
    >
      <div className="grid place-items-center rounded-lg border-2 border-dashed border-fg-3 text-md font-medium">Drop to upload</div>
    </FileInputDropzone>
  );
}
