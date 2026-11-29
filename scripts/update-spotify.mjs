import { readFile, writeFile } from "node:fs/promises";

const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env;
if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
  throw new Error("Missing Spotify credentials in environment variables.");
}

async function getAccessToken() {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: SPOTIFY_REFRESH_TOKEN }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);
  return (await res.json()).access_token;
}

async function getTopTracks(token) {
  const res = await fetch("https://api.spotify.com/v1/me/top/tracks?time_range=long_term&limit=5", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Top tracks request failed: ${res.status}`);
  return (await res.json()).items ?? [];
}

const esc = (s) => s.replace(/[|<>\[\]]/g, " ").trim();

function render(tracks) {
  if (!tracks.length) return "*No tracks available right now.*";
  const rows = tracks.map((t) => {
    const art = t.album.images.at(-2)?.url ?? t.album.images[0]?.url ?? "";
    const artists = esc(t.artists.map((a) => a.name).join(", "));
    return `| <a href="${t.external_urls.spotify}"><img src="${art}" width="56" alt="${esc(t.album.name)}"/></a> | **[${esc(t.name)}](${t.external_urls.spotify})**<br><sub>${artists}</sub> |`;
  });
  return ["| | |", "|:--|:--|", ...rows].join("\n");
}

const token = await getAccessToken();
const section = render(await getTopTracks(token));

const readme = await readFile("README.md", "utf8");
const updated = readme.replace(
  /<!-- SPOTIFY:START -->[\s\S]*<!-- SPOTIFY:END -->/,
  `<!-- SPOTIFY:START -->\n${section}\n<!-- SPOTIFY:END -->`
);
await writeFile("README.md", updated);
console.log("README updated.");
