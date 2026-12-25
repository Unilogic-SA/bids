export default function Page() {
  return (
    <div style={{ display: "flex", gap: 12, padding: 12, background: "#888" }}>
      {[320, 360, 390, 430].map((width) => (
        <iframe key={width} title={`w${width}`} src="/workspace" width={width} height={740} style={{ border: 0, background: "white", flex: "none" }} />
      ))}
    </div>
  )
}
