# Implementation Plan: Full Fleet Suite Finalization, Testing & Operational Runbook

## 1. Executive Summary & User Alignment

Based on your preferences, this plan addresses the end-to-end completion, rigorous validation, and documentation of the **TrakMaroc Fleet Telemetry Platform**:
1. **Scope**: Full Fleet Suite completion across all 12 operational modules (Live GPS Map, Trip History & Replay, Tracker Inventory, Geofencing Perimeters, Odometer Maintenance Reminders, Driver Performance & RSE Hours, Fuel Analytics, Live ETA Sharing, and the TrakMaroc Mobile App).
2. **Testing Strategy**: A dual-tier quality assurance framework comprising:
   - **Automated Test Suite**: Unit and logic tests validating telemetry math (odometer countdowns, speed limits, geofence containment, and driver shift timers).
   - **Interactive In-App Scenario Simulator**: An operator-facing test panel allowing dispatchers to trigger, observe, and verify live alerts (overspeed, geofence breach, oil change threshold, immobilizer engagement, driver rest violations) in real time.
3. **Documentation**: An **Operational Fleet Management Runbook & User Manual** (`USER_MANUAL.md` / `FLEET_RUNBOOK.md`) covering standard operating procedures, alarm triage, driver assignment protocols, and maintenance scheduling.

---

## 2. Architecture & Domain Visual Standards (B2B SaaS Fleet Telematics)

Following the `frontend-design` constitution and B2B SaaS dashboard guidelines:
- **Layout Math & Hierarchy**: Maintain the fixed 260px collapsible sidebar, top navigation with breadcrumbs and mobile/portal mode toggles, and high-density viewport.
- **Tabular Numerals & Monospace Discipline**: Strictly enforce `font-mono tabular-nums` for all sensor readings (odometer km, fuel liters, speed km/h, voltage, timestamps, and Moroccan license plates `12345 | أ | 1`).
- **Zero-Pill Discipline**: Avoid decorative capsule pills. Use clean, unboxed typography with semantic status indicators (Emerald for compliant/active, Amber for approaching maintenance/idle, Crimson for breaches/overdue).
- **Trilingual Localization**: Complete alignment across French (primary), Arabic (RTL support with Cairo font), and English.

---

## 3. Feature-by-Feature Implementation Details

### Phase 1: Full Fleet Suite Completion & Polish
- **Predictive Maintenance & Odometer Reminders**:
  - Verify seamless integration between vehicle odometers and scheduled maintenance intervals (e.g. 10,000 km oil changes).
  - Ensure auto-renew functionality advances the threshold upon service confirmation and creates corresponding workshop log records.
- **Geofence Perimeters & Vehicle Assignment**:
  - Ensure polygon cancellation/clear controls, circle sliders, and multi-vehicle binding operate smoothly across both portal and mobile views.
- **Driver Management & RSE Compliance**:
  - Connect driver metrics (eco-score, harsh braking, daily driving hours, fatigue limit warnings) with active vehicle telematics.
- **TrakMaroc Mobile Field App (`MobileAppView.tsx`)**:
  - Verify the 5-tab native mobile layout (Unités, Carte GPS, Trajets, Alertes, Profil/Paramètres), vehicle detail sheets, and remote immobilizer confirmation modal.

### Phase 2: Interactive In-App Test Simulator
- **Dedicated Simulation Console**:
  - Integrate a floating or header-accessible **"Simulateur de Scénarios Télématiques"** (Scenario Simulator).
  - Enable one-click triggers for:
    1. *Franchissement de Géofence* (Unauthorized perimeter exit or restricted zone intrusion).
    2. *Excès de Vitesse Sectoriel* (Vehicle exceeding zone or highway speed cap).
    3. *Alerte Odomètre Imminente* (Vehicle reaching 1,000 km warning threshold before scheduled oil change).
    4. *Coupure Moteur à Distance (Immobilizer)* (Command transmission and status acknowledgment).
    5. *Dépassement du Temps de Conduite Continue (RSE)* (Fatigue alert for drivers exceeding continuous drive limits).
    6. *Coupure Alimentation Tracker (Power Cut)* (Tampering alarm).
- **Real-Time Feedback**:
  - Two-tone synthesized audio alerts via Web Audio API.
  - Floating toast notifications and persistent entry in the central `AlertsPanel`.

### Phase 3: Automated Test Suite
- **Test Runner Setup**:
  - Configure `vitest` or a lightweight automated verification script to test:
    - Odometer remaining calculation and threshold status (`ok`, `approaching`, `overdue`).
    - Geofence point-in-polygon and distance-to-center algorithms.
    - Driver daily driving hours and fatigue compliance checks.
    - Localization dictionaries for completeness (FR, AR, EN).
- **Execution Script**:
  - Add `"test"` script to `package.json` for reproducible CI/verification runs.

### Phase 4: Operational Fleet Runbook & User Manual
- **`FLEET_RUNBOOK.md` & `USER_MANUAL.md`**:
  - **Module 1: Introduction & Architecture**: System overview, GPS tracker hardware types (Teltonika, Queclink), sovereign CNDP hosting.
  - **Module 2: Daily Dispatch Operations**: Live tracking map navigation, vehicle status colors, trip history playback.
  - **Module 3: Geofence Creation & Vehicle Assignment**: Setting mandatory corridors and restricted no-go zones.
  - **Module 4: Odometer Maintenance Management**: Configuring recurring service intervals (10,000 km oil changes), approaching limit alert triage, service completion workflows.
  - **Module 5: Driver Performance & Compliance**: Eco-driving scoring, duty hours tracking, safety infraction management.
  - **Module 6: TrakMaroc Mobile Guide**: Field technician and driver mobile usage.
  - **Module 7: Alarm Escalation Matrix**: Critical vs Warning incident responses and emergency engine cut-off protocols.

---

## 4. Verification Plan & Test Automation

1. **Compilation & Type Safety**:
   - Run `npm run lint` (`tsc --noEmit`) to verify zero TypeScript errors.
   - Run `npm run build` (`vite build`) to verify clean bundle generation.
2. **Automated Logic Verification**:
   - Execute the test suite covering odometer, geofence, and driver compliance functions.
3. **End-to-End Simulation Testing**:
   - Trigger each scenario in the in-app simulator and confirm audio, toast, map overlay, and alert feed updates.
4. **Localization & Accessibility**:
   - Toggle between French and Arabic to verify RTL layout, font rendering, and zero layout overflow.

---

## 5. Next Steps
Upon your approval of this plan, execution will begin immediately with the automated test suite setup, scenario simulator integration, and documentation publication.
