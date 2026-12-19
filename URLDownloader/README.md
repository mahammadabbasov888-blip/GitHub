# URLDownloader

A Node.js app for previewing and downloading publicly accessible direct image and video URLs.

## Run locally
1. Install Node.js 20 or newer.
2. Open this folder in a terminal.
3. Run `npm install`.
4. Run `npm start`.
5. Visit `http://localhost:3000`.

## Limitations
- The URL must point directly to a public image or video file and allow server-side access.
- This is not a universal extractor for YouTube, TikTok, Instagram, private posts, DRM-protected media, or login-only pages.
- The 1080p/720p/360p selector is displayed, but this version downloads the original source. Real transcoding requires an FFmpeg service.
- GitHub Pages hosts static files only. Run the Node.js server on a separate Node host for working API endpoints.
- Only save media you have permission to download.

## API
- GET /api/info?url=<encoded-url>
- GET /api/stream?url=<encoded-url>
- GET /api/download?url=<encoded-url>
