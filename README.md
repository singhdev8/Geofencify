# Geofencify

**Try the demo, no account needed: https://geofencify.onrender.com/demo/**

![A phone walking through zones in the demo](docs/demo.gif)

Draw circular zones on a map and get an alert when you enter or leave one. Every entry and exit is saved to an activity log.

A zone can be marked as restricted. If the app's camera and microphone preview is running when you enter a restricted zone, it is switched off.

## How it works

The browser watches your location. On each update, the app works out the distance to the centre of every zone with the haversine formula and compares it with the radius. When you cross a boundary, it shows an alert and saves the event.

- **Frontend:** React, Leaflet, OpenStreetMap, Tailwind CSS, Vite
- **Backend:** Node.js, Express, MongoDB, JWT login

## The demo

The demo is a simulation, in `Frontend/demo`. A phone walks through a made-up city, and you can:

- drag the phone, or click a street to walk there
- add zones, move them, and change their size and rules
- call the phone and see which zones keep it silent
- allow your real camera, which switches off in restricted zones and comes back on when the phone leaves

It runs entirely in the browser, with no server or database, and uses the same distance calculation as the app.

The simulated phone goes further than the app does. In restricted zones the app switches off its own camera and microphone preview. A website can't silence a phone or block other apps.

## Running it

You need Node.js 20 or later and a MongoDB database.

```bash
git clone https://github.com/singhdev8/Geofencify.git
cd Geofencify/Backend
npm install
cp .env.example .env    # then add your own values
npm run dev
```

In a second terminal:

```bash
cd Geofencify/Frontend
npm install
npm run dev
```

The demo is at http://localhost:5173/demo/ and works without the backend. Run its tests with `npm test`.

For the full app, open http://localhost:5173, create an account and allow location access. Click the map to add a zone.

To try it without walking around, open Chrome DevTools, choose **More tools > Sensors** and change the location.

## Putting it online

One server delivers both the web page and the API. `render.yaml` sets this up on [Render](https://render.com):

1. In Render, choose **New > Blueprint** and pick this repository.
2. Paste your MongoDB connection string when it asks for `MONGODB_URI`. The JWT secret is created for you.
3. In MongoDB Atlas, allow connections from Render under **Network Access**.

On any other host, build the page with `npm run build` in `Frontend`, then run `npm start` in `Backend` with the variables from `.env.example`.

## API

All routes except signup and login need an `Authorization: Bearer <token>` header.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/signup` | Create an account |
| POST | `/api/auth/login` | Log in |
| GET, POST | `/api/geofences` | List or add your zones |
| DELETE | `/api/geofences/:id` | Delete a zone |
| GET, POST | `/api/logs` | List or add entries and exits |

## Limits

- It only works while the page is open. Browsers don't share location with closed tabs.
- It only controls its own camera preview, not other apps or tabs.
- Accuracy depends on the device. Indoors it can be off by more than the radius of a small zone.
