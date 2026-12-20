// A tiny proxy that lets the startpage read RSS feeds from other sites.
// Call it like:  https://your-proxy.onrender.com/?url=https://forum.example.com/feed.xml
//
// Settings (environment variables):
//   ALLOWED_HOSTS   forums the proxy may fetch, comma separated.
//                   Example: forum.example.com,other-forum.org
//                   If empty, the proxy refuses everything.
//   ALLOWED_ORIGIN  the address your startpage is served from.
//                   Example: https://you.github.io  (default: any page)

const http = require("http");

const allowedHosts = (process.env.ALLOWED_HOSTS || "")
  .split(",")
  .map(h => h.trim().toLowerCase())
  .filter(Boolean);
const allowedOrigin = process.env.ALLOWED_ORIGIN || "*";
const port = process.env.PORT || 10000;
const maxBytes = 2 * 1024 * 1024;

http.createServer(async (req, res) => {
  const cors = { "Access-Control-Allow-Origin": allowedOrigin };

  try {
    const wanted = new URL(req.url, "http://localhost").searchParams.get("url");
    const target = new URL(wanted);

    if (!["http:", "https:"].includes(target.protocol)) throw new Error("bad protocol");

    if (!allowedHosts.includes(target.hostname.toLowerCase())) {
      res.writeHead(403, cors);
      return res.end("That host is not in ALLOWED_HOSTS.");
    }

    const upstream = await fetch(target, {
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "startpage-feed-proxy" },
    });

    const body = await upstream.text();
    if (body.length > maxBytes) throw new Error("too big");

    res.writeHead(upstream.status, {
      ...cors,
      "Content-Type": upstream.headers.get("content-type") || "text/xml",
    });
    res.end(body);
  } catch (err) {
    res.writeHead(400, cors);
    res.end("Bad request.");
  }
}).listen(port, () => console.log("feed proxy listening on " + port));
