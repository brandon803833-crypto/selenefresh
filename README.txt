SELENE FRESH — SELF-HOSTED BROWSER HUB

This is a new, clean project; it does not copy Selene's private source code or backend.

Deploy on Render:
- Create a NEW Web Service from this GitHub repository.
- Runtime: Node
- Build command: npm install
- Start command: npm start
- Choose Free if available.
- No environment variables are required.

After deployment, test:
https://YOUR-SERVICE.onrender.com/health
Expected JSON: {"ok":true,"service":"selene-fresh-browser"}

Then open the service root URL.

IMPORTANT:
- This project includes a Scramjet/Wisp backend setup, but it has not been live-tested in this environment.
- The in-site browser uses the Scramjet route /scramjet/ followed by the target URL.
- Many websites restrict proxying, embedding, login, video playback, or cross-origin access. No proxy can guarantee every site will work.
- Do not expose an unrestricted public proxy to strangers without abuse controls and monitoring.
