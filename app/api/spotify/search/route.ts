import { NextRequest, NextResponse } from "next/server";

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

async function getSpotifyToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(
        process.env.SPOTIFY_CLIENT_ID + ":" + process.env.SPOTIFY_CLIENT_SECRET
      ).toString("base64"),
    },
    body: "grant_type=client_credentials",
  });
  const data = await res.json();
  console.error("Spotify token response:", JSON.stringify(data));
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken as string;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q");
  const type = request.nextUrl.searchParams.get("type") || "track";
  if (!q) return NextResponse.json({ error: "Missing query" }, { status: 400 });
  try {
    const token = await getSpotifyToken();
    const searchUrl = "https://api.spotify.com/v1/search?q=" + encodeURIComponent(q) + "&type=" + encodeURIComponent(type) + "&limit=10";
    console.error("Spotify search URL:", searchUrl);
    const res = await fetch(searchUrl, { headers: { Authorization: "Bearer " + token } });
    console.error("Spotify search status:", res.status);
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: "Spotify search failed" }, { status: 500 });
  }
}
