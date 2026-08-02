# Isobar — Weather Dashboard

A real-time weather website: city search, current conditions, a temperature
forecast graph, and a 5-day outlook. Built with HTML, CSS, Bootstrap 5,
JavaScript, and React (loaded via CDN — no build tools required).

## Project structure

```
weather-website/
├── index.html      Page shell — loads Bootstrap, React, Babel, Chart.js, and our files
├── css/
│   └── styles.css   Custom theme layered on top of Bootstrap
├── js/
│   └── app.js        The React application (components, data fetching, chart)
└── README.md
```

## Running it locally

Because the page fetches data with `fetch()`, some browsers block that when
you open `index.html` directly from disk (`file://…`). Serve it over a
local HTTP server instead — pick whichever you have installed:

```bash
# Python 3
cd weather-website
python3 -m http.server 8000

# Node (no install needed)
npx serve weather-website

# VS Code
# Right-click index.html -> "Open with Live Server"
```

Then open `http://localhost:8000` (or whatever port your tool prints).

## Deploying it

This is a static site (no server-side code), so any static host works.
Two of the simplest, both free for a project like this:

- **Netlify** — drag the `weather-website` folder onto https://app.netlify.com/drop
- **GitHub Pages** — push this folder to a GitHub repo, then enable Pages
  in the repo's Settings → Pages, pointing at the branch/folder

Either way, once deployed, the URL Netlify/GitHub gives you is the whole
website — no further setup needed.

## About the API key

`js/app.js` currently has an OpenWeather API key written directly in the
client-side code (see the comment at the top of that file). That's fine
while you're the only one running it locally, but once this site is
public, anyone can view-source the page and copy the key. If that matters
to you, the fix is to add a small backend (a single serverless function
works well — Netlify Functions, Vercel Functions, or similar) that holds
the key and forwards requests to OpenWeather, so the browser talks to your
function instead of OpenWeather directly.

## Stack notes

- **React** is loaded via CDN (`react`, `react-dom` UMD builds) and the
  JSX in `app.js` is compiled in the browser by **Babel Standalone**. This
  keeps the project buildless and easy to open/edit, but it does mean
  visitors' browsers do the JSX compilation on every load. If this grows
  into a bigger project, the natural next step is to move to a proper
  build tool (Vite is the simplest) and precompile the JSX ahead of time.
- **Bootstrap 5** supplies the grid, cards, buttons, form controls, and
  dark theme base; `css/styles.css` layers a custom palette on top of it.
- **Chart.js** draws the temperature line graph.