import { ImageResponse } from "next/og";

export const alt = "Pratidhwani: the second teacher";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #1b1740 0%, #2d2670 100%)",
          color: "white",
        }}
      >
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: 60,
            background: "#f5b301",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 56,
            fontWeight: 800,
            color: "#1b1740",
          }}
        >
          Pr
        </div>
        <div style={{ fontSize: 88, fontWeight: 800, marginTop: 36 }}>Pratidhwani</div>
        <div style={{ fontSize: 40, marginTop: 12, color: "#c9c3f5" }}>
          The second teacher: children read aloud, the app listens.
        </div>
        <div style={{ fontSize: 28, marginTop: 36, color: "#f5b301" }}>
          Voice by Gnani · LLM calls through Prune · HackOdisha 6.0
        </div>
      </div>
    ),
    size,
  );
}
