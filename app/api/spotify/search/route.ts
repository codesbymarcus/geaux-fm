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
    if (type === "album") {
      // Albums: Spotify only
      const token = await getSpotifyToken();
      const url = "https://api.spotify.com/v1/search?q=" + encodeURIComponent(q) + "&type=album&limit=10";
      const res = await fetch(url, { headers: { Authorization: "Bearer " + token } });
      const data = await res.json();
      return NextResponse.json(data);
    }

    if (type === "artist") {
      // Artists: Spotify only
      const token = await getSpotifyToken();
      const url = "https://api.spotify.com/v1/search?q=" + encodeURIComponent(q) + "&type=artist&limit=10";
      const res = await fetch(url, { headers: { Authorization: "Bearer " + token } });
      const data = await res.json();
      return NextResponse.json(data);
    }

    // Tracks: hybrid Spotify + iTunes
    const [spotifyToken] = await Promise.all([getSpotifyToken()]);

    const [spotifyRes, itunesRes] = await Promise.all([
      fetch(
        "https://api.spotify.com/v1/search?q=" + encodeURIComponent(q) + "&type=track&limit=10",
        { headers: { Authorization: "Bearer " + spotifyToken } }
      ),
      fetch(
        "https://itunes.apple.com/search?term=" + encodeURIComponent(q) + "&entity=song&limit=40&sort=popular"
      ),
    ]);

    const [spotifyData, itunesData] = await Promise.all([
      spotifyRes.json(),
      itunesRes.json(),
    ]);

    const spotifyTracks = (spotifyData.tracks?.items || []).map((t: any) => ({
      id: "sp_" + t.id,
      name: t.name,
      artists: t.artists,
      album: t.album,
      popularity: t.popularity + 100, // boost spotify results to top
      source: "spotify",
    }));

    // Convert iTunes results to Spotify-like format
    const spotifyIds = new Set(spotifyTracks.map((t: any) => t.name.toLowerCase() + "_" + t.artists?.[0]?.name?.toLowerCase()));
    const itunesTracks = (itunesData.results || [])
      .filter((r: any) => {
        const key = r.trackName?.toLowerCase() + "_" + r.artistName?.toLowerCase();
        return !spotifyIds.has(key);
      })
      .map((r: any) => ({
        id: "it_" + r.trackId,
        name: r.trackName,
        artists: [{ name: r.artistName }],
        album: {
          name: r.collectionName || "",
          images: [
            { url: r.artworkUrl100 || r.artworkUrl60 || "" },
            { url: r.artworkUrl60 || "" },
            { url: r.artworkUrl60 || "" },
          ],
        },
        popularity: r.trackTimeMillis ? Math.min(99, Math.floor(r.trackTimeMillis / 300000)) : 50,
        source: "itunes",
      }));

    const combined = [...spotifyTracks, ...itunesTracks]
      .sort((a: any, b: any) => b.popularity - a.popularity)
      .slice(0, 40);

    return NextResponse.json({ tracks: { items: combined } });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
