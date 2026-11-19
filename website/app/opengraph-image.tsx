import { ImageResponse } from "next/og";

export const alt = "ePlate.my — JPJePlate installation in Johor Bahru";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#101216", color: "white", padding: "64px", fontFamily: "sans-serif", borderTop: "16px solid #c62828" }}>
      <div style={{ display: "flex", fontSize: 36, color: "#ff7777" }}>ePlate.my</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontSize: 72, fontWeight: 700 }}>JPJePlate in Johor Bahru</div>
        <div style={{ fontSize: 32, color: "#d3d6dc" }}>Order support · Workshop installation</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28 }}>
        <span>Permas Jaya, Johor Bahru</span><span>RM150 installed package</span>
      </div>
    </div>, size
  );
}
