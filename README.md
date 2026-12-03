# Claude Wrapped

Your year with Claude as a story of slides: top conversations, top topics, your biggest day, your Claude hour, how much of it happened after dark, your longest streak, Claude Code tokens and models, and a personality to finish. The last slide saves as a 1080 × 1920 image.

## Using it

1. On claude.ai, open Settings → Privacy → Export data. You'll get an email with a download link.
2. Open the site and drop the .zip on the page (no need to unzip it).
3. Optional: add your Claude Code logs folder (`~/.claude/projects`) for tokens, models and projects.

Or press "Try a sample year" to see it with made-up data.

## Privacy

It's a static site with no server and no analytics. The export is read by JavaScript in your browser tab and never uploaded.

The page sets a Content-Security-Policy with `connect-src 'none'`, so the browser itself blocks any attempt to send data out (fetch, XHR, beacons, websockets). Scripts load only from this site, and images, fonts and form submissions are locked down so they can't be used to smuggle data out either. The only outside requests are the Google Fonts stylesheet and font files, which load before you open anything. You can confirm it in your browser's developer tools: the Network tab stays empty while your export is read.

## Running locally

Any static file server works, for example:

```
python -m http.server 8000
```

Then open http://localhost:8000.

---

Claude Wrapped is an unofficial fan project, not made by or affiliated with Anthropic or Spotify. Claude is a trademark of Anthropic.
