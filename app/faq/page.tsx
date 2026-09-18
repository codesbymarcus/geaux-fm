"use client";
import { useState } from "react";

const BRAND_COLOR = "#0097A7";

const faqData = {
  general: {
    label: "General",
    items: [
      { q: "What is Geaux?", a: "Geaux is a two-sided marketplace that connects live DJs with their audience in real time. Patrons can discover DJs who are currently performing, send song requests with tips attached, and interact with the music experience — all from their phone, no app download required." },
      { q: "Do I need to download an app?", a: "Patrons don’t need an app at all. Just scan the DJ’s QR code or visit their Geaux profile link and you’re in — it works right in your phone’s browser. DJs can use the web app or download the iOS app for a native experience." },
      { q: "Is Geaux free to use?", a: "Creating an account is free for both DJs and patrons. There are no subscriptions or monthly fees. Geaux takes a small 7% platform fee from tips — that’s it. Patrons pay the amount they choose to tip, and DJs keep 93% of every tip received." },
      { q: "What makes Geaux different from other request apps?", a: "Most request apps are just digital napkins — patrons type a song name and hope the DJ sees it. Geaux attaches real money to every request through tips, giving DJs a financial incentive to engage with their audience. It works on any hardware, requires no app download for patrons, and DJs keep 93% of every tip." },
      { q: "What equipment do I need?", a: "None specifically. Geaux is completely hardware-agnostic. Whether you’re spinning on CDJs, controllers, turntables, or a laptop — if you’re DJing, Geaux works for you. All you need is a phone or device with a browser." },
    ],
  },
  djs: {
    label: "For DJs",
    items: [
      { q: "How do I sign up as a DJ?", a: "Visit geaux.fm and create an account with your email. Set up your DJ profile with your name, bio, genres, and avatar. Once your profile is ready, connect your payout method through Stripe and you’re ready to Geaux Live." },
      { q: "How do I get paid?", a: "Tips are processed through Stripe Connect. When a patron sends a song request with a tip, the payment goes through Stripe’s secure payment system. Geaux takes a 7% platform fee and you keep 93%. Payouts are deposited directly to your bank account on Stripe’s standard payout schedule." },
      { q: "How does Geaux Live work?", a: "When you’re performing, click the Geaux Live button on your dashboard and select your DJ Set Time. This makes you discoverable to patrons nearby and activates your QR code for accepting song requests and tips. When your set ends or the timer expires, your session closes automatically." },
      { q: "What is the Now Playing feature?", a: "Now Playing lets you display the track you’re currently spinning. Search for the song via our built-in search and it shows up on your public profile so patrons can see what’s playing in real time. It helps set the vibe and gives patrons context for their requests." },
      { q: "How do patrons find me?", a: "Two ways: patrons can scan your personal QR code at the venue — print it out, put it on a sticker, display it on a screen near the booth. Or they can search for active DJs on geaux.fm and find you directly. Each DJ gets a unique profile link (geaux.fm/dj/yourname) you can share anywhere." },
      { q: "Can I decline a song request?", a: "You’re always in control of your set. Song requests are just that — requests. You decide what gets played. The tip is for the engagement and consideration, not a guarantee the song will be played." },
    ],
  },
  patrons: {
    label: "For Patrons",
    items: [
      { q: "How do I request a song?", a: "Scan the DJ’s QR code at the venue or visit their Geaux profile link. Browse the DJ’s info, type in the song you want to hear, attach a tip, and submit. The DJ receives your request in real time on their dashboard." },
      { q: "Do I need to create an account?", a: "No. Patrons can request songs and send tips without creating an account. Just scan the QR code, submit your request, and pay — completely anonymous if you want it to be." },
      { q: "How much does it cost to request a song?", a: "You choose the tip amount. There’s a small minimum to cover payment processing, but beyond that it’s up to you. Want to make sure the DJ sees your request? A bigger tip helps it stand out." },
      { q: "Is my payment information secure?", a: "Absolutely. All payments are processed through Stripe, one of the world’s leading payment platforms. Geaux never sees, stores, or has access to your credit card number or payment details. Everything is handled through Stripe’s PCI-compliant infrastructure." },
      { q: "Will my requested song definitely be played?", a: "Song requests are not guaranteed to be played. DJs have full creative control over their sets. Your tip shows appreciation and puts your request in front of the DJ, but ultimately the DJ decides what fits the vibe of the moment." },
      { q: "What are Top 8 favorites?", a: "Top 8 lets you save your favorite DJs to your profile for quick access. When one of your favorite DJs goes Geaux Live, you’ll be able to find them fast and send requests right away." },
    ],
  },
};

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ transition: "transform 0.25s ease", transform: open ? "rotate(180deg)" : "rotate(0deg)", flexShrink: 0 }}>
      <path d="M5 7.5L10 12.5L15 7.5" stroke={BRAND_COLOR} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FAQItem({ question, answer, isOpen, onToggle }: { question: string; answer: string; isOpen: boolean; onToggle: () => void }) {
  return (
    <div style={{ borderBottom: "1px solid #2A2A2A" }}>
      <button onClick={onToggle} className="w-full flex items-center justify-between gap-4 py-5 text-left" style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "'Space Grotesk', sans-serif", fontSize: "16px", fontWeight: 600, color: isOpen ? BRAND_COLOR : "#fff", transition: "color 0.2s ease", lineHeight: 1.4 }}>
        <span>{question}</span>
        <ChevronIcon open={isOpen} />
      </button>
      <div style={{ maxHeight: isOpen ? "300px" : "0px", opacity: isOpen ? 1 : 0, transition: "max-height 0.3s ease, opacity 0.25s ease", overflow: "hidden" }}>
        <p className="text-sm text-gray-400 pb-5" style={{ lineHeight: 1.7 }}>{answer}</p>
      </div>
    </div>
  );
}

export default function FAQPage() {
  const [activeTab, setActiveTab] = useState("general");
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const toggleItem = (key: string) => setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));
  const tabs = Object.entries(faqData);

  return (
    <div className="min-h-screen bg-black text-white" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <div className="max-w-2xl mx-auto px-6 py-16">
        <div className="mb-6">
          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Back to home</a>
        </div>
        <div className="mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: BRAND_COLOR, fontFamily: "'Space Grotesk', sans-serif" }}>Support</p>
          <h1 className="text-4xl font-bold mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif", lineHeight: 1.1 }}>Frequently Asked Questions</h1>
          <p className="text-base text-gray-400" style={{ maxWidth: "520px", lineHeight: 1.6 }}>Everything you need to know about requesting songs, tipping DJs, and getting the most out of Geaux.</p>
        </div>

        <div className="flex gap-1 mb-8 rounded-xl p-1" style={{ background: "#141414" }}>
          {tabs.map(([key, section]) => (
            <button key={key} onClick={() => setActiveTab(key)} className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all" style={{ fontFamily: "'Space Grotesk', sans-serif", background: activeTab === key ? BRAND_COLOR : "transparent", color: activeTab === key ? "#fff" : "#6B6B6B" }}>
              {section.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border px-6" style={{ background: "#1A1A1A", borderColor: "#2A2A2A" }}>
          {faqData[activeTab as keyof typeof faqData].items.map((item, i) => {
            const key = activeTab + "-" + i;
            return <FAQItem key={key} question={item.q} answer={item.a} isOpen={!!openItems[key]} onToggle={() => toggleItem(key)} />;
          })}
        </div>

        <div className="mt-12 text-center rounded-xl border p-8" style={{ background: "#141414", borderColor: "#2A2A2A" }}>
          <p className="text-lg font-semibold mb-2" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Still have questions?</p>
          <p className="text-sm text-gray-400 mb-5">Reach out and we’ll get back to you.</p>
          <a href="mailto:support@geaux.fm" className="inline-block px-7 py-3 rounded-lg text-sm font-semibold text-white transition" style={{ background: BRAND_COLOR, fontFamily: "'Space Grotesk', sans-serif" }}>Contact Support</a>
        </div>
      </div>
    </div>
  );
}
