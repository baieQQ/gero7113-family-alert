# Family alert prototype

English | [中文](README.zh.md)

Final project for GERO7113, Applications of Intelligent Technologies in Elderly Care, Institute of Gerontology, National Cheng Kung University.

Older adults measure their blood pressure and blood oxygen at home, and often they are the only ones who ever see the numbers. This prototype tests one question: when a reading is sent to a family member who lives apart, does a notification that states the next step lead to a different response than a notification that shows only the number?

Live site: https://gero7113-family-alert.vercel.app/?lang=en

## Pages

| Page | What it shows |
|---|---|
| `/` | The notification on the family member's phone. Version A shows the number only. Version B shows the number plus the next step. Four scenarios |
| `/#a`, `/#b` | Test mode. One phone and one question: "What would you do next?" A scenario can follow, for example `/#b-spo2` |
| `/results.html` | Test statistics, recent readings and family reports, all read from the database |
| `/flow.html`, `/flow-en.html` | UI flow for the family app (Chinese, English) |
| `/box.html` | A 3D concept of the device on the older adult's side |

Every page has a Chinese/English switch in the top right corner. Adding `?lang=en` to the address opens the English version directly.

## Architecture

```
Browser (static pages)
   │  fetch
   ▼
Backend: Vercel Serverless Functions (api/)
   │  REST, key kept in environment variables
   ▼
Database: Supabase (Postgres)
```

The browser never talks to the database directly. The threshold card is applied on the backend. The rules live in `rules.js`, shared by the backend and the browser. The browser computes the advice itself only when the backend cannot be reached, and it says so on screen.

### Backend API

| Method | Path | What it does |
|---|---|---|
| POST | `/api/reports` | Takes the family member's report, works out the advice from the threshold card, and saves the reading and the report |
| GET | `/api/reports` | The latest 20 reports |
| GET | `/api/readings` | The latest 14 readings |
| POST | `/api/responses` | Saves one test answer (version, scenario, choice, seconds) |
| GET | `/api/responses` | Answer counts for version A and version B |

### Tables

The schema is in `supabase/schema.sql`.

- `readings`: a measurement (blood pressure, blood oxygen, or no reading) and which zone of the threshold card it falls in
- `family_reports`: what the family member reported and the advice given, linked to one reading
- `test_responses`: answers from the test

Row level security is enabled on all three tables. Only reading and inserting are allowed.

## Running it locally

Requires Node 18 or later and the Vercel CLI.

```bash
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm test                     # checks the threshold card rules
npx vercel dev               # http://localhost:3000
```

## Notes

- All numbers are sample data. There is no data from any real person.
- The thresholds and advice are examples, not medical advice.
- The code was written by the team together with Claude (Anthropic).
