export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading workspace"
      style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(3,1fr)", margin: "6vw" }}
    >
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ background: "#ffffffcf", padding: 24, borderRadius: 24 }}>
          <div style={{ background: "#eef0f7", height: 130, borderRadius: 12 }} />
          <div style={{ background: "#eef0f7", height: 20, width: "70%", marginTop: 16 }} />
        </div>
      ))}
    </div>
  );
}
