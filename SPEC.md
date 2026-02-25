# Manual Calendar System — UI + Event Creation (Draft v0.1)

## 1) Calendar View Layout (Week Grid)

### Weekly layout
- Primary view is a **week-by-day grid**:
  - **7 columns** (one per day of week).
  - **Time rows** running vertically down each day column.
  - **Events** populate into the grid based on their start time → end time range.

### Scrolling behavior
- The calendar grid is **vertically scrollable** to cover a full day.
- The visible viewport shows roughly **~12 hours at a time** (comfortable "window").
- User scrolls up/down to move through the day (e.g., early morning → late night).
- **Default view**: user's screen starts at **6am to 6pm**.

---

## 2) Create Button + Object Types

### Create control
- A **"Create +"** button is visible on screen.
- Clicking opens a **dropdown** with these creation types:
  - **Event**
  - **Class**
  - **Assignment**
  - **Task** (placeholder as 4th type until finalized)

---

## 3) Manual "Add Event" Form (Order + Fields)

When user chooses **Create → Event**, open an **Add Event** panel/tab with fields in this **top-to-bottom order**:

| Field | Required | Control |
|-------|----------|--------|
| **Title** | Yes | Single-line text input. Must be provided to save/create. |
| **Start Date/Time** | Yes | Custom date/time picker (Section 4). |
| **End Date/Time** | Yes | Same picker style as Start. Represents end of time range. |
| **Description** | No | Multi-line text field. |
| **Location** | No | Single-line text field. |
| **Color** | No (override) | Shows current color swatch. Click opens color wheel picker. Overrides default per-type color for this item. |

---

## 4) Date/Time Picker (Wheel System + Rollover Rules)

### Picker style
- **Wheel-based picker** (scroll wheels), similar to common mobile "spinner" controls.

### Wheels included
- **Month wheel**: scroll through 12 months.
- **Day wheel**: scroll through valid days for the selected month. Must update dynamically based on month (and year, if added later) — no invalid dates (e.g., Feb 30).
- **Hour wheel**: scroll hours.
- **Minute wheels**: per-digit control:
  - **Tens digit wheel**: 0–5 (increments by 10 minutes).
  - **Ones digit wheel**: 0–9 (increments by 1 minute).

### Coordinated rollover behavior (critical UX)
- Wheels are **linked** so they behave "like time," not independent pickers.
- **Examples:**
  - Minutes 59 → 00 → hour wheel increments by 1 automatically.
  - Minutes 00 → 59 (backward) → hour wheel decrements by 1 automatically.
  - Day past last day of month → month increments, day resets appropriately.
- Goal: scrolling feels **continuous and natural** (no "stuck" time).
- *(Year wheel can be added later if needed.)*

---

## 5) Color Defaults + Customization

### Defaults
Each object type has its own default color:
- **Event**: default color A  
- **Class**: default color B  
- **Assignment**: default color C  
- **Task** (placeholder): default color D  

### Override per item
- In the Add Event form (and analog forms for other types), provide a **color swatch**.
- Clicking opens a **color wheel** for user selection.
- Chosen color is stored on that item (overriding the type default).

---

## 6) Notes / Open Items to Confirm Later

- Confirm the **4 total object types** (dropdown: Event, Class, Assignment, Task).
- Confirm how **Class / Assignment / Task** differ in:
  - Required fields  
  - Default duration behavior (if any)  
  - How they render in the weekly grid  
- Confirm whether events can be **all-day** or **multi-day** (not specified yet).
- Confirm whether there's any **timezone handling** (not specified yet).

---

## 7) Classes — Internal Documentation + AI Read/Write Requirements

- Each class is stored in its own file (one file per class).
- File includes: expanded schedule (every meeting in the term), requirements before each meeting (readings, prep), assignments and assessments.
- All important state lives in files so AI integration can be stateless.

## 8) MySchool Assumptions (Configurable Defaults)

- **Credits:** 1.0, 1.5, 3.0, 4.5
- **Meeting frequency:** 1.5 → 1×/week; 3.0 → 2×/week; 4.5 → 3×/week
- **Term:** Trimesters (3 terms/year). Each term: 10 weeks instruction + 1 finals week.
- Meeting dates are generated from class days/times + term start.

## 9) Syllabus Scraping Output (Class Files)

- AI produces a structured class file: full meeting table, readings/prep per meeting, assignments.
- Unplaced syllabus content goes in a “leftovers/unparsed” section at the end (raw chunk + why it couldn’t be mapped).

## 10) Class Click + AI Pop-out

- Clicking a class meeting opens details: what’s required before that class (readings, prep, assignments).
- A button opens an AI pop-out chat. When messaging from this context, the AI reads the class file first.
- If the AI cannot respond accurately, escalate to a stronger model with the class file and original syllabus; that model may propose fixes (e.g. rewriting events).

## 11) Assessments + Assignments

- Assessments (quizzes/tests/midterms/finals) and assignments are subcategories of a class, stored in the same class file.
- Assessments share one color. Assignments can be attached to meetings (before-class) and/or due on dates.

## 12) Tasks

- Tasks are a standalone category (not in class files). Storage and UI details TBD.

---

*Next: extend this doc in the same style for Class and Assignment creation forms (field order + how they show on the calendar).*
