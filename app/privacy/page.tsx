export default function PrivacyPolicy() {
  return (
    <main style={{ background: "#000", minHeight: "100vh", padding: "40px 24px", maxWidth: "700px", margin: "0 auto", fontFamily: "sans-serif", color: "#fff" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: "900", marginBottom: "8px" }}>Privacy Policy</h1>
      <p style={{ color: "#6B7280", marginBottom: "32px" }}>Last updated: June 30, 2026</p>
      <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginTop: "24px" }}>Information We Collect</h2>
      <p style={{ color: "#9CA3AF", lineHeight: "1.7" }}>We collect email addresses for account creation, display names, song request history, and payment information processed securely through Stripe. We do not store payment card details.</p>
      <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginTop: "24px" }}>How We Use Your Information</h2>
      <p style={{ color: "#9CA3AF", lineHeight: "1.7" }}>Your information is used to operate the Geaux platform — enabling song requests, connecting patrons with DJs, and processing tips. We do not sell your data to third parties.</p>
      <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginTop: "24px" }}>Third Party Services</h2>
      <p style={{ color: "#9CA3AF", lineHeight: "1.7" }}>We use Stripe for payment processing, Supabase for data storage, and Spotify for music search. Each service has its own privacy policy.</p>
      <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginTop: "24px" }}>Contact</h2>
      <p style={{ color: "#9CA3AF", lineHeight: "1.7" }}>For privacy questions, contact us at support@geaux.fm</p>
    </main>
  );
}
