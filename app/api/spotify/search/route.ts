import { NextRequest, NextResponse } from "next/server";

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

async function getSpotifyToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const creds = Buffer.from(
    process.env.SPOTIFY_CLIENT_ID + ":" + process.env.SPOTIFY_CLIENT_SECRET
  ).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + creds,
    },
    body: "grant_type=client_credentials",
  });
  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken as string;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") || "";
  const type = request.nextUrl.searchParams.get("type") || "track";
  if (!q) return NextResponse.json({ error: "Missing query" }, { status: 400 });
  try {
    const token = await getSpotifyToken();
    const url = "https://api.spotify.com/v1/search?q=" + encodeURIComponent(q) + "&type=" + type + "&limit=50";
    const res = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Spotify error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
