# FeedbackOS V2 — Hospital Admin Panel

A production-grade hospital feedback management system built with React (Vite) + Google Apps Script (backend) + Google Sheets (database), deployed on Netlify.

---

## Architecture

```
Netlify (Frontend: React/Vite)
        ↓ HTTPS API calls
Google Apps Script (Web App — REST API)
        ↓ read/write
Google Sheets (Database)
```

---

## 1. Google Sheets Setup

Create a new Google Sheet with these exact tab names:

| Sheet Name    | Columns                                                                                                                 |
|---------------|-------------------------------------------------------------------------------------------------------------------------|
| Hospitals     | hospital_id, name, address, phone, email, admin_name, logo, admin_username, admin_password_hash                        |
| Patients      | id, hospital_id, patient_name, uhid, doctor, mobile, email, admission_date, discharge_date, category_id, department_id, location_id, visit_type_id, form_id, feedback_link, feedback_status, created_at |
| Forms         | id, hospital_id, name, visit_type_id, sections_json, created_at                                                        |
| Feedback      | id, patient_id, hospital_id, rating, doctor_rating, nursing_rating, cleanliness, responses_json, submitted_at, google_review_reached |
| Logs          | id, hospital_id, event, category, level, actor, details, timestamp                                                     |
| Config_Items  | id, hospital_id, type, name, extra_json                                                                                 |

### Add a hospital (first row in Hospitals sheet):
- `hospital_id`: e.g. `HOSP-001`
- `admin_username`: e.g. `admin`
- `admin_password_hash`: SHA-256 hash of password, or plain text during testing
- `name`, `address`, `phone`, `email`, `admin_name`: fill as needed

---

## 2. Google Apps Script Setup

1. Open [script.google.com](https://script.google.com) → New project
2. Replace `Code.gs` with the contents of `backend/Code.gs`
3. Set Script Properties (Project Settings → Script Properties):
   ```
   SPREADSHEET_ID = your-google-sheet-id
   JWT_SECRET = your-random-secret-string (32+ chars)
   FRONTEND_URL = https://your-netlify-app.netlify.app
   ```
4. Deploy → **New Deployment** → Web App:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the Web App URL

---

## 3. Frontend Setup

### Local development
```bash
npm install
cp .env.example .env.local
# Set VITE_API_BASE_URL to your Apps Script URL
npm run dev
```

### Netlify Deployment
1. Push this repo to GitHub
2. Connect to Netlify (New site from Git)
3. Build settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Environment variables → Add:
   - `VITE_API_BASE_URL` = your Google Apps Script Web App URL
5. Deploy

---

## 4. API Endpoints

All requests must include `Authorization: Bearer <token>` header (except `/admin/login`).

### Auth
| Method | Path | Body |
|--------|------|------|
| POST | `/admin/login` | `{ hospital_id, username, password }` |

### Dashboard
| Method | Path | Query |
|--------|------|-------|
| GET | `/admin/dashboard` | `?range=lifetime\|24h\|7d\|1m\|3m\|6m\|1y` |
| GET | `/admin/hospital` | — |

### Config
| Method | Path | |
|--------|------|-|
| GET | `/admin/config` | Get all dynamic dropdowns |
| POST | `/admin/config/item` | `{ type, name }` |
| DELETE | `/admin/config/item/{type}/{id}` | — |

### Patients
| Method | Path | |
|--------|------|-|
| GET | `/admin/patients` | Filters: range, department_id, category_id, location_id, search, page |
| POST | `/admin/patient/create` | Full patient object |

### Forms
| Method | Path | |
|--------|------|-|
| GET | `/admin/forms` | — |
| GET | `/admin/forms/{id}` | — |
| POST | `/admin/forms` | `{ name, visit_type_id, sections }` |
| PUT | `/admin/forms/{id}` | `{ name, visit_type_id, sections }` |
| DELETE | `/admin/forms/{id}` | — |

### Logs
| Method | Path | Query |
|--------|------|-------|
| GET | `/admin/logs` | `?range=&category=&page=` |

### Analytics
| Method | Path | Query |
|--------|------|-------|
| GET | `/admin/analytics` | `?range=&dept=&visit_type=&category=` |
| GET | `/admin/analytics/feedback` | `?range=&page=` |

---

## 5. Features

- ✅ Token-based auth (JWT via Apps Script)
- ✅ Hospital-specific data isolation
- ✅ Dynamic dropdowns (categories, departments, locations, visit types)
- ✅ Visit Type → Form mapping (one-to-one)
- ✅ Patient link generation with WhatsApp sharing
- ✅ Activity logging (all actions)
- ✅ Analytics with charts (Recharts)
- ✅ PDF export (jsPDF) for activity logs
- ✅ Excel export (SheetJS) for analytics
- ✅ IST (Indian Standard Time) throughout
- ✅ Mobile-responsive UI
- ✅ Netlify-ready build

---

## 6. Google Apps Script — URL Routing Note

Google Apps Script does not natively support path routing like Express. All requests go to the same URL. The frontend sends `?path=/admin/dashboard` as a query parameter, and `doGet`/`doPost` dispatches based on `e.parameter.path`.

The Axios client is pre-configured for this in `src/api/client.js` — no additional setup needed if you use the `api` instance.

> **Important:** If you update the Apps Script, redeploy as a **new version** (not the same deployment) or the old cached version will still be served.
