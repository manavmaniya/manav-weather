# Skyline Weather

[Open the public dashboard](https://manavmaniya.github.io/manav-weather/)

Use Node 22.19 or newer with npm. Run `npm ci`, then `npm run dev` for the Vite development server. Run `npm run build` for TypeScript checking and the production bundle. Source lives in src. The release script copies the dist files to the repository root for GitHub Pages. Stage the current dist files at their root-relative paths when publishing.

## Hosting and storage

GitHub Pages serves static files. The browser calls Open-Meteo directly and stores favorites, preferences and the last non-GPS forecast locally. Using the location button shares rounded coordinates with the forecast providers. Viewing the map requests tiles for the area from OpenStreetMap and RainViewer. Radar coverage varies. Do not infer dry weather from an empty overlay.

Run `npm start` after building to serve the app and forecast API on http://127.0.0.1:4173/. Set the process environment variable MONGODB_URI to a dedicated MongoDB connection to enable a ten-minute city forecast cache in skyline_weather.city_forecasts. Keep connection details out of git. The server does not store GPS lookups or user profiles. Set HOST and PORT to change the bind address. Use HTTPS for a remote deployment.

Run `node backend-test.mjs` to check input validation, forecast data and cache reuse against an isolated temporary MongoDB process. The first run downloads a MongoDB binary. Set SKIP_MONGO=1 to test the plain Express configuration.

## Features and limits

The installed PWA can reopen the last saved city forecast offline. Search, map tiles, air quality and new forecasts require connectivity. Notifications are opt-in for the current session. An open app checks for changes every 15 minutes, subject to browser throttling. These are modelled conditions, not official emergency alerts.

Device AI attempts a browser-provided, already available LanguageModel. If unavailable, local k-means groups 24 hourly forecast vectors by temperature, precipitation probability and wind. The app displays the longest consecutive window in a cluster weighted toward 23 °C, lower rain chance and lighter wind. No external AI key is used.

Weather and geocoding from Open-Meteo and GeoNames. Air data from CAMS via Open-Meteo. Mapping by Leaflet with OpenStreetMap contributors and RainViewer. See in-app links for attribution.
