import { ImageResponse } from "next/og";

/** Icône « maskable » (formes rondes d'Android et de certains bureaux). */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#111827" }}>
        <svg width="300" height="300" viewBox="0 0 22 22">
          <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#2dd4bf" />
        </svg>
      </div>
    ),
    { width: 512, height: 512 },
  );
}
