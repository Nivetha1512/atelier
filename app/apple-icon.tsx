import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F3E9D7",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 128,
            height: 128,
            borderRadius: 28,
            background: "#7A3E2E",
            color: "#FBF6EA",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 84,
            fontFamily: "Georgia, serif",
            fontStyle: "italic",
          }}
        >
          A
        </div>
      </div>
    ),
    { ...size },
  );
}
