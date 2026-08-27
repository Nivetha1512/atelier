import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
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
            width: 340,
            height: 340,
            borderRadius: 48,
            background: "#7A3E2E",
            color: "#FBF6EA",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 210,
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
