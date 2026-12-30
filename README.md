# Geofencify

Draw circular zones on a map and get an alert when you enter or leave one. Every entry and exit is saved to an activity log.

A zone can be marked as restricted. If the app's camera and microphone preview is running when you enter a restricted zone, it is switched off.

## How it works

The browser watches your location. On each update, the app works out the distance to the centre of every zone with the haversine formula and compares it with the radius. When you cross a boundary, it shows an alert and saves the event.

- **Frontend:** React, Leaflet, OpenStreetMap, Tailwind CSS, Vite
- **Backend:** Node.js, Express, MongoDB, JWT login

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

Open http://localhost:5173, create an account and allow location access. Click the map to add a zone.

To try it without walking around, open Chrome DevTools, choose **More tools > Sensors** and change the location.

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
