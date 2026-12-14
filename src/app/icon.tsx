import { ImageResponse } from "next/og";

/** Icône du back-office (onglet et application installée) : distincte de celle du site public. */
export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        <svg width="512" height="512" viewBox="0 0 22 22">
          <rect width="22" height="22" rx="6" fill="#111827" />
          <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#2dd4bf" />
          <circle cx="17.5" cy="17.5" r="3" fill="#f59e0b" />
        </svg>
      </div>
    ),
    size,
  );
}
