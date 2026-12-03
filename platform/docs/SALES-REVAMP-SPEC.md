# Sales module revamp: specification

Status: **Implemented** (branch `feat/sales-revamp`, migration `20261203000012_sales_revamp.sql`) · 2026-12-03 · D1–D4 decided as recommended · Replaces the lead → quotation → booking pipeline (migrations 0003, 0004, 0011).

## 0. Summary

Sales gets three sections and two kinds of user:

- **Quotations**: submitted from the website using a form the Owner builds. The Owner reviews each one and either **schedules a visit**, **rejects** it, or **expires** it.
- **Leads**: contact-form enquiries. The Owner calls the person, logs what happened, and then **schedules a visit**, marks them **contacted**, or marks them **not interested**.
- **Scheduled Visits**: one shared record type, created from a quotation or a lead and assigned to a Worker or to the Owner. The assignee marks it **Done** and writes remarks.

Booking (customer self-booking, availability slots, appointments) is removed. All existing sales data is wiped.

### Decisions needed before build

These change what gets built. Each one has a recommendation, and the spec is written to that recommendation.

| #      | Decision                                                                                                                                                                                                                                               | Recommendation                                                                                                                                                                                                   | If decided the other way                                                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **D1** | Which form does the website's quote page use? Today `/get-a-quote` runs the **instant-quote wizard** (configured in _Quote estimator_, channel `website_quote`). The admin **Form designer** builds versioned forms, but the website doesn't use them. | Make the **Form designer** form the website's quotation form, because the brief asks for an Owner-built form with configurable fields. Retire the wizard, `POST /public/v1/quote-requests` and `email-estimate`. | Keep the wizard as "the form". `quotations.form_version_id` becomes nullable, and a nullable `estimate jsonb` stores the wizard's price range. The rest of this spec stays the same. |
| **D2** | The portal has 4 roles today (`viewer`, `editor`, `admin`, `super_admin`). The brief says there are exactly two user types.                                                                                                                            | **Owner** = `admin` or `super_admin` (Ian is `super_admin`). Add a **`worker`** role. Delete `viewer` and `editor` once no account uses them, and until then keep them out of Sales entirely.                    | If `viewer` and `editor` are kept, they get no Sales access. Sales checks for `admin`.                                                                                               |
| **D3** | The brief gives visits only two states, Scheduled and Done. Real visits also get cancelled (the customer drops out, or the visit was a duplicate).                                                                                                     | v1 has no cancel. The Owner can **reschedule** or **reassign** a Scheduled visit. Add a `cancelled` state later if it's needed.                                                                                  | Add a `cancelled` value to `visit_status` and a required reason. The source quotation or lead goes back to New / Contacted.                                                          |
| **D4** | The append-only audit log still holds personal data from the wiped rows.                                                                                                                                                                               | **Purge** the audit rows for the dropped sales tables in the wipe migration.                                                                                                                                     | Keep them. Personal data from deleted customers then stays in `audit_logs` indefinitely.                                                                                             |

> **D1 reversed (migration 0014):** the website keeps its multi-step instant quote wizard. It is driven
> entirely from the admin portal → **Quote estimator** (questions, options, prices, which fields are
> required / optional / hidden, room limits); saving there updates the website within seconds. Each
> request becomes a **New** quotation (`source = website_quote`) holding the answers and the server-calculated
> estimate, and is reviewed like any other. "Email me my estimate" creates a lead (`estimate_email`).
> Form designer forms still work and create `source = form` quotations. The old per-person routing is removed:
> the Owner reviews every quotation and assigns the visit.

### Assumptions

| #   | Assumption                                                                                                                                                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | **Owner** means every account with role ≥ `admin`. There can be more than one. The UI says "Owner" but checks the role rank.                                                                                                                                                                          |
| A2  | Quotations and Leads are **independent**. A website quotation doesn't create a lead, and a lead doesn't become a quotation. (Today every quotation has to belong to a lead. That rule goes.)                                                                                                          |
| A3  | Leads come from the website **contact form** and the chat widget's **callback request** (`source` = `contact_form` / `callback`). The Owner can also add a lead by hand (`manual`) after a phone call.                                                                                                |
| A4  | "Service interested in" points to `services.id` when the website sends a known service, and otherwise keeps the free text the visitor chose (`service_label`).                                                                                                                                        |
| A5  | A visit has a **due date** (required) and an optional **time** (`due_time`). Engineers usually need an arrival time, but the brief only asks for a date.                                                                                                                                              |
| A6  | Each quotation or lead has **at most one visit** in v1. Follow-up visits are out of scope.                                                                                                                                                                                                            |
| A7  | Workers never read the `quotations` or `leads` tables. When a visit is scheduled, the **customer details it needs** (name, phone, email, address, postcode, service, and a brief from the Owner) are **copied onto the visit**. This gives Workers everything they need for the job and nothing else. |
| A8  | Quotation, lead and visit states with no way out are **final** in v1: Rejected, Expired, Not interested, Done. Mistakes are corrected with a note. Nothing can be reopened.                                                                                                                           |
| A9  | **Expire** is a manual Owner action. The nightly expiry job (`valid_until`) is removed, and quotations have no price or validity period any more.                                                                                                                                                     |
| A10 | Activity is **append-only**. Nobody can edit or delete it, the Owner included. "All activity retained" holds by construction.                                                                                                                                                                         |
| A11 | Duplicate leads (same email or phone within 30 days) are merged into the existing lead, which increases `submission_count`, as happens today. Duplicate quotations are kept as separate quotations.                                                                                                   |
| A12 | Workers are told about a new assignment **by email** (outbox `visit.assigned`). The in-app notification bell stays Owner-only.                                                                                                                                                                        |
| A13 | Spam or test submissions can be **soft-deleted** by the Owner, but only while they are still New and have no visit.                                                                                                                                                                                   |

---

## 1. Roles and permissions

### 1.1 Roles

| Role       | Key (rank)                       | Who                   | Scope                                                                       |
| ---------- | -------------------------------- | --------------------- | --------------------------------------------------------------------------- |
| **Owner**  | `admin` (30), `super_admin` (40) | Ian and any co-owner  | All of Sales plus the rest of the portal. Only `super_admin` manages users. |
| **Worker** | `worker` (**5**, new)            | Engineers and fitters | **Only** the visits assigned to them                                        |

`worker` gets rank 5 on purpose. Every existing RLS policy grants read access through `app.has_role('viewer')` (rank 10), so a Worker is automatically shut out of every table that isn't Sales: content, services, reviews, users and audit. No policy outside Sales has to change.

> **As built (migration 0013):** only **Worker** (`worker`) and **Owner** (`super_admin`, shown as "Owner") can be
> given to anyone; a database constraint refuses the rest. `viewer`, `editor` and `admin` remain only as internal
> permission thresholds that policies compare ranks against. Existing admins became Owners; viewers and editors
> became Workers.

### 1.2 Permission matrix

✅ = allowed · ❌ = not allowed · _own_ = only rows where `assigned_to` is the current user.

| Entity                             | Action                                                | Owner                                                   | Worker               | Notes                                                                  |
| ---------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------- |
| **Quotation form** (Form designer) | View                                                  | ✅                                                      | ❌                   |                                                                        |
|                                    | Create / edit / publish                               | ✅                                                      | ❌                   | Publishing makes an immutable version (existing behaviour)             |
|                                    | Delete                                                | ✅                                                      | ❌                   | Soft delete, and only if it has no submissions                         |
| **Quotation**                      | View                                                  | ✅                                                      | ❌                   |                                                                        |
|                                    | Create                                                | ❌ (website only)                                       | ❌                   | Created only by public submissions                                     |
|                                    | Edit contact fields                                   | ❌                                                      | ❌                   | What the customer submitted is the record. Corrections go in activity. |
|                                    | Change status (Schedule / Reject / Expire)            | ✅                                                      | ❌                   | Only from **New**                                                      |
|                                    | Delete                                                | ✅ soft, New only (A13)                                 | ❌                   |                                                                        |
|                                    | Assign                                                | via visit                                               | ❌                   | Quotations have no assignee. Visits do.                                |
| **Lead**                           | View                                                  | ✅                                                      | ❌                   |                                                                        |
|                                    | Create                                                | ✅ (`manual`)                                           | ❌                   | The website creates leads through the public API                       |
|                                    | Edit contact fields                                   | ✅                                                      | ❌                   | Fixing a phone number, for example                                     |
|                                    | Change status (Contacted / Not interested / Schedule) | ✅                                                      | ❌                   |                                                                        |
|                                    | Delete                                                | ✅ soft, New only (A13)                                 | ❌                   |                                                                        |
| **Scheduled Visit**                | View                                                  | ✅ all                                                  | ✅ _own_             |                                                                        |
|                                    | Create                                                | ✅ (only through Schedule Visit on a quotation or lead) | ❌                   |                                                                        |
|                                    | Edit date, time, brief or address                     | ✅ while Scheduled                                      | ❌                   |                                                                        |
|                                    | Assign / reassign                                     | ✅ while Scheduled                                      | ❌                   | Assignee is a Worker or an Owner                                       |
|                                    | Mark Done with remarks                                | ✅                                                      | ✅ _own_             | Only from Scheduled                                                    |
|                                    | Delete                                                | ❌                                                      | ❌                   | See D3                                                                 |
| **Activity**                       | View                                                  | ✅ all                                                  | ✅ _own visits only_ | Workers don't see activity on the source quotation or lead             |
|                                    | Add                                                   | ✅                                                      | ✅ _own visits only_ |                                                                        |
|                                    | Edit / delete                                         | ❌                                                      | ❌                   | Append-only (A10)                                                      |
| **Team**                           | Invite Worker or Owner                                | ✅ `super_admin`                                        | ❌                   | Existing Team page, with `worker` added to the role picker             |

Enforcement has three layers, as today: **RLS** in Postgres is authoritative, the **API** guards routes with `@Roles(...)` plus Worker scoping, and the **UI** hides what the user can't use.

---

## 2. Database schema

Postgres (Supabase). Conventions match the existing tables: `uuid` primary keys, `timestamptz`, `created_by`/`updated_by` stamped by `app.install_row_triggers`, `version` for optimistic locking, and `deleted_at` for soft deletes where the matrix allows them.

### 2.1 Enums

| Type                  | Values                                                           |
| --------------------- | ---------------------------------------------------------------- |
| `quotation_status`    | `new`, `scheduled`, `rejected`, `expired`                        |
| `lead_status`         | `new`, `contacted`, `visit_scheduled`, `not_interested`          |
| `lead_source`         | `contact_form`, `callback`, `manual`                             |
| `visit_status`        | `scheduled`, `done`                                              |
| `visit_source`        | `quotation`, `lead`                                              |
| `sales_activity_kind` | `note`, `call`, `email`, `status_change`, `assignment`, `system` |

New role row: `('worker', 'Worker', 5, 'Sees and completes only the site visits assigned to them')`.

### 2.2 `quotation_forms`, `quotation_form_fields`, `quotation_form_versions`: **kept as is**

This is configuration, not sales data, so it isn't wiped. The field types, conditions, `maps_to` and immutable published versions already cover "configurable fields". One change: `maps_to` gains `address_line`, so a form can give a visit an address.

### 2.3 `quotations`

| Column                                                                          | Type               | Null | Default / rule                                                             |
| ------------------------------------------------------------------------------- | ------------------ | ---- | -------------------------------------------------------------------------- |
| `id`                                                                            | uuid               | no   | PK, `gen_random_uuid()`                                                    |
| `reference`                                                                     | text               | no   | unique, `Q-YYYY-NNNNNN` (new sequence starting at 1)                       |
| `form_id`                                                                       | uuid               | no   | FK `quotation_forms`                                                       |
| `form_version_id`                                                               | uuid               | no   | FK `quotation_form_versions` (the version the customer filled in)          |
| `status`                                                                        | `quotation_status` | no   | `new`                                                                      |
| `customer_name`                                                                 | text               | no   | 1–160 chars                                                                |
| `email`                                                                         | citext             | yes  |                                                                            |
| `phone`                                                                         | text               | yes  | as entered                                                                 |
| `phone_e164`                                                                    | text               | yes  | normalised, `^\+[1-9][0-9]{6,14}$`                                         |
| `address_line`                                                                  | text               | no   | `''`                                                                       |
| `postcode`                                                                      | text               | yes  |                                                                            |
| `service_id`                                                                    | uuid               | yes  | FK `services`                                                              |
| `message`                                                                       | text               | no   | `''`                                                                       |
| `answers`                                                                       | jsonb              | no   | `{}`, keyed by the field keys of `form_version_id`                         |
| `attachments`                                                                   | jsonb              | no   | `[]`, `[{fieldKey, path, name, size, mime}]` in bucket `quotation-uploads` |
| `attribution`                                                                   | jsonb              | no   | `{}`, UTM, referrer, landing path                                          |
| `ip_hash`, `user_agent`                                                         | text               | yes  | for spam forensics                                                         |
| `submitted_at`                                                                  | timestamptz        | no   | `now()`                                                                    |
| `decided_at`                                                                    | timestamptz        | yes  | set when leaving `new`                                                     |
| `decided_by`                                                                    | uuid               | yes  | FK `admin_users`                                                           |
| `rejection_remarks`                                                             | text               | yes  |                                                                            |
| `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` | standard           |      |                                                                            |

**Constraints**

- `quotations_contactable`: `email is not null or phone_e164 is not null`
- `quotations_rejected_has_remarks`: `status <> 'rejected' or length(btrim(rejection_remarks)) > 0`
- `quotations_decided_consistent`: `(status = 'new') = (decided_at is null)`

**Indexes**

- `quotations_list_idx (status, submitted_at desc, id desc) where deleted_at is null`: tabs and cursor paging
- `quotations_search_trgm` GIN on `customer_name || email || reference || postcode`
- `quotations_email_idx (email) where deleted_at is null`, `quotations_phone_idx (phone_e164) where deleted_at is null`: "has this person asked before?"

Removed compared with today: `quotation_items` (the whole table), `lead_id`, `area_id`, `channel`, currency/subtotal/discount/total, `valid_until`, `quoted_at`, `assigned_to`.

### 2.4 `leads`

| Column                                           | Type              | Null | Default / rule                              |
| ------------------------------------------------ | ----------------- | ---- | ------------------------------------------- |
| `id`                                             | uuid              | no   | PK                                          |
| `reference`                                      | text              | no   | unique, `L-YYYY-NNNNNN`                     |
| `full_name`                                      | text              | no   | 1–160                                       |
| `email`                                          | citext            | yes  |                                             |
| `email_normalized`                               | text              | yes  | for duplicate matching                      |
| `phone`                                          | text              | yes  |                                             |
| `phone_e164`                                     | text              | yes  | normalised                                  |
| `postcode`                                       | text              | yes  |                                             |
| `message`                                        | text              | no   | `''`                                        |
| `service_id`                                     | uuid              | yes  | FK `services` (A4)                          |
| `service_label`                                  | text              | no   | `''`, the free text from the form           |
| `source`                                         | `lead_source`     | no   |                                             |
| `status`                                         | `lead_status`     | no   | `new`                                       |
| `not_interested_reason`                          | text              | yes  | optional                                    |
| `attribution`                                    | jsonb             | no   | `{}`                                        |
| `consent_marketing`                              | boolean           | no   | `false`                                     |
| `submission_count`                               | integer           | no   | `1` (A11)                                   |
| `last_submitted_at`                              | timestamptz       | no   | `now()`                                     |
| `last_contacted_at`                              | timestamptz       | yes  | set by _Mark contacted_ or a logged call    |
| `closed_at`, `closed_by`                         | timestamptz, uuid | yes  | set on `visit_scheduled` / `not_interested` |
| standard audit columns + `deleted_at`, `version` |                   |      |                                             |

**Constraints**: `leads_contactable` (`email is not null or phone_e164 is not null`), `(status in ('new','contacted')) = (closed_at is null)`.

**Indexes**

- `leads_list_idx (status, last_submitted_at desc, id desc) where deleted_at is null`
- `leads_email_norm_idx (email_normalized, created_at desc) where deleted_at is null`: duplicate check
- `leads_phone_idx (phone_e164, created_at desc) where deleted_at is null`: duplicate check
- `leads_search_trgm` GIN on `full_name || email || phone || reference`

Removed compared with today: `score`, `assigned_to`, `duplicate_of_id`, `area_id`, `lost_reason`, `converted_*`, and the pipeline-driven status sync.

### 2.5 `scheduled_visits` (new)

The origin is stored as `source_type` plus **two typed foreign keys**, rather than a single untyped `source_id`. Real FKs keep referential integrity. The API also exposes `sourceId` for convenience.

| Column                                                        | Type           | Null | Default / rule                                                                                        |
| ------------------------------------------------------------- | -------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| `id`                                                          | uuid           | no   | PK                                                                                                    |
| `reference`                                                   | text           | no   | unique, `V-YYYY-NNNNNN`                                                                               |
| `source_type`                                                 | `visit_source` | no   |                                                                                                       |
| `quotation_id`                                                | uuid           | yes  | FK `quotations`, `on delete restrict`                                                                 |
| `lead_id`                                                     | uuid           | yes  | FK `leads`, `on delete restrict`                                                                      |
| `due_date`                                                    | date           | no   | must be today or later when set or changed (Europe/London)                                            |
| `due_time`                                                    | time           | yes  | A5                                                                                                    |
| `assigned_to`                                                 | uuid           | no   | FK `admin_users`. The assignee must be active with role `worker`, `admin` or `super_admin` (trigger). |
| `status`                                                      | `visit_status` | no   | `scheduled`                                                                                           |
| `brief`                                                       | text           | no   | `''`, the Owner's instructions to the assignee                                                        |
| `customer_name`                                               | text           | no   | copied from the source (A7)                                                                           |
| `phone`, `email`, `address_line`, `postcode`, `service_label` | text           | yes  | copied from the source (A7). The Owner can edit them while Scheduled.                                 |
| `completion_remarks`                                          | text           | yes  |                                                                                                       |
| `completed_at`                                                | timestamptz    | yes  |                                                                                                       |
| `completed_by`                                                | uuid           | yes  | FK `admin_users`                                                                                      |
| `scheduled_by`                                                | uuid           | no   | FK `admin_users`                                                                                      |
| standard audit columns + `version`                            |                |      | No `deleted_at` (D3)                                                                                  |

**Constraints**

- `visits_one_source`: `(source_type = 'quotation' and quotation_id is not null and lead_id is null) or (source_type = 'lead' and lead_id is not null and quotation_id is null)`
- `visits_done_consistent`: `(status = 'done') = (completed_at is not null and completed_by is not null and length(btrim(completion_remarks)) > 0)`

**Indexes**

- `visits_quotation_uq unique (quotation_id) where quotation_id is not null` (A6)
- `visits_lead_uq unique (lead_id) where lead_id is not null` (A6)
- `visits_assignee_idx (assigned_to, status, due_date)`: the Worker's "My visits", and the RLS predicate
- `visits_due_idx (status, due_date, due_time)`: the Owner's board, plus overdue and today views

### 2.6 `sales_activity` (replaces `activity_notes`)

| Column         | Type                  | Null | Notes                                                        |
| -------------- | --------------------- | ---- | ------------------------------------------------------------ |
| `id`           | uuid                  | no   | PK                                                           |
| `quotation_id` | uuid                  | yes  | FK, `on delete cascade`                                      |
| `lead_id`      | uuid                  | yes  | FK, `on delete cascade`                                      |
| `visit_id`     | uuid                  | yes  | FK, `on delete cascade`                                      |
| `kind`         | `sales_activity_kind` | no   |                                                              |
| `body`         | text                  | no   | `''`                                                         |
| `meta`         | jsonb                 | no   | `{}`, e.g. `{from, to}` for status changes or `{assigneeId}` |
| `author_id`    | uuid                  | yes  | null means a system entry                                    |
| `created_at`   | timestamptz           | no   | `now()`                                                      |

**Constraint**: `num_nonnulls(quotation_id, lead_id, visit_id) = 1`.
**Indexes**: one partial index per subject: `(quotation_id, created_at desc) where quotation_id is not null`, and the same for `lead_id` and `visit_id`.
**Append-only**: `update` and `delete` are revoked from every role, and a trigger calls `app.forbid_mutation()`.

### 2.7 Relationships

```mermaid
erDiagram
  quotation_forms ||--o{ quotation_form_versions : "publishes"
  quotation_form_versions ||--o{ quotations : "filled in as"
  services |o--o{ quotations : "service"
  services |o--o{ leads : "service"
  quotations ||--o| scheduled_visits : "source (0..1)"
  leads ||--o| scheduled_visits : "source (0..1)"
  admin_users ||--o{ scheduled_visits : "assigned_to"
  quotations ||--o{ sales_activity : ""
  leads ||--o{ sales_activity : ""
  scheduled_visits ||--o{ sales_activity : ""
```

### 2.8 Database-enforced rules (triggers)

The database stays the single source of truth for state, as today. The rules below hold however a row is changed: through the API or by hand in SQL.

1. **`guard_quotation_transition`**: `status` only moves from `new` to `scheduled`, `rejected` or `expired`. `scheduled` is only allowed if a visit with this `quotation_id` exists in the same transaction (deferred constraint trigger). `decided_at` and `decided_by` are stamped automatically.
2. **`guard_lead_transition`**: `new → contacted`, `new|contacted → visit_scheduled | not_interested`. `visit_scheduled` needs a visit (deferred). `closed_at` and `closed_by` are stamped.
3. **`guard_visit`**: on insert, the source must be `new` (quotation) or `new|contacted` (lead). The assignee's role is checked. `status` only moves `scheduled → done`. Once `done`, nothing changes. If the user is not an Owner (`not app.has_role('admin')`), **only** `status`, `completion_remarks`, `completed_at` and `completed_by` may change, and only on their own row.
4. **`log_sales_activity`**: every status change and (re)assignment writes a `status_change` or `assignment` row automatically. When a visit is completed, the same remarks are **also written to the source quotation or lead** as a `system` entry, so the Owner sees them on the original timeline.

### 2.9 Row-level security

| Table              | `authenticated` (portal users)                                                                                                                          | `nxtgen_api` (public submissions, jobs)                                                                         | `anon`                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `quotations`       | select/insert/update: `app.has_role('admin')`. No delete (soft delete by update).                                                                       | select; insert                                                                                                  | none                                   |
| `leads`            | same as quotations                                                                                                                                      | select; insert; update (`submission_count`, `last_submitted_at`, `message`, `attribution`) for duplicate merges | none                                   |
| `scheduled_visits` | select: `has_role('admin') or assigned_to = app.current_user_id()`. Update: same predicate, narrowed further by trigger 3. Insert: `has_role('admin')`. | select (outbox emails)                                                                                          | none                                   |
| `sales_activity`   | select/insert: `has_role('admin')`, **or** `visit_id` is one of the user's own visits                                                                   | insert (system entries)                                                                                         | none                                   |
| form tables        | unchanged                                                                                                                                               | unchanged                                                                                                       | unchanged (published forms are public) |

---

## 3. Workflows and state diagrams

### 3.1 Quotation

```mermaid
stateDiagram-v2
  [*] --> New: Customer submits the website form
  New --> New: Owner adds activity / note
  New --> Scheduled: Schedule visit (date + assignee required) → creates a Scheduled Visit
  New --> Rejected: Reject (remarks required)
  New --> Expired: Expire
  Scheduled --> [*]
  Rejected --> [*]
  Expired --> [*]
```

All three actions are available only from **New**. Scheduling happens in **one transaction**: insert the visit (with the customer details copied), set the quotation to `scheduled`, log the activity, and queue the `visit.assigned` email. Notes can still be added in any state.

### 3.2 Lead

```mermaid
stateDiagram-v2
  [*] --> New: Contact form / callback / manual
  New --> Contacted: Mark contacted (after the discovery call)
  New --> VisitScheduled: Schedule visit
  Contacted --> VisitScheduled: Schedule visit
  New --> NotInterested: Mark not interested
  Contacted --> NotInterested: Mark not interested
  VisitScheduled --> [*]
  NotInterested --> [*]
```

Logging a **call** (`kind = call`) sets `last_contacted_at` but doesn't change the status. The Owner decides when to mark the lead Contacted. A repeat submission from the same person merges into the existing lead (A11), adds a `system` activity row, and leaves the status alone.

### 3.3 Scheduled Visit

```mermaid
stateDiagram-v2
  [*] --> Scheduled: Created from a Quotation or a Lead
  Scheduled --> Scheduled: Owner reschedules (date/time) or reassigns
  Scheduled --> Done: Assignee (or Owner) marks done (remarks required)
  Done --> [*]
```

"Overdue" isn't a status. It's computed as `status = 'scheduled' and due_date < today` and shown as a badge.

### 3.4 End-to-end sequence (quotation path)

```mermaid
sequenceDiagram
  actor C as Customer
  participant W as Website
  participant API
  participant DB
  actor O as Owner
  actor K as Worker
  C->>W: Fill in quotation form
  W->>API: POST /public/v1/forms/{key}/submissions
  API->>DB: insert quotations (status=new) + outbox quotation.submitted
  DB-->>O: Notification bell + email
  O->>API: POST /admin/v1/quotations/{id}/activity (notes)
  O->>API: POST /admin/v1/quotations/{id}/schedule-visit
  API->>DB: tx: insert scheduled_visits, quotation→scheduled, activity, outbox visit.assigned
  DB-->>K: Email "New visit V-2026-000012 on 10 Dec"
  K->>API: POST /admin/v1/visits/{id}/complete {remarks}
  API->>DB: visit→done, activity on visit + quotation
```

---

## 4. Screens

### 4.1 Owner (admin portal)

The sidebar's **Sales** section becomes _Quotations · Leads · Visits_. _Bookings_ is removed.

| Screen               | Route                  | Contents                                                                                                                                                                                                                 | Actions                                                                                                                                                                                                                                       |
| -------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**        | `/`                    | Tiles: New quotations, New leads, Visits due today, Overdue visits. A list of the next 7 days of visits. (The booking tiles go.)                                                                                         | Click through to filtered lists                                                                                                                                                                                                               |
| **Quotations list**  | `/quotations`          | Tabs New · Scheduled · Rejected · Expired · All, each with a count. Search by name, email, reference or postcode. Columns: reference, customer, service, postcode, submitted, status, and the visit date when scheduled. | Open, soft-delete (New only)                                                                                                                                                                                                                  |
| **Quotation review** | `/quotations/:id`      | Customer and contact details; the answers rendered from the exact form version submitted; attachments; activity timeline with a note box; the linked visit card once scheduled                                           | **Schedule visit** (dialog: date\*, time, assignee\* from Workers + Owners, brief, address prefilled) · **Reject** (dialog: remarks\*) · **Expire** (confirm) · Add note / log call. The action bar disappears once the quotation leaves New. |
| **Leads list**       | `/leads`               | Tabs New · Contacted · Visit scheduled · Not interested · All. Columns: reference, name, phone, service, source, last submitted, last contacted.                                                                         | Open, **Add lead** (manual), soft-delete (New only)                                                                                                                                                                                           |
| **Lead detail**      | `/leads/:id`           | Contact (tap-to-call, mailto), message, service, source/attribution, number of submissions, activity timeline                                                                                                            | **Log call** · Add note · **Mark contacted** · **Schedule visit** (same dialog) · **Mark not interested** (optional reason) · Edit contact details                                                                                            |
| **Visits**           | `/visits`              | Grouped Overdue · Today · Upcoming · Done. Filter by assignee and date range. Columns: date/time, reference, customer, postcode, assignee, source (link).                                                                | Open                                                                                                                                                                                                                                          |
| **Visit detail**     | `/visits/:id`          | Copied customer details, brief, source link, timeline                                                                                                                                                                    | **Reschedule** · **Reassign** · Edit brief/address · **Mark done** (remarks\*) · Add note                                                                                                                                                     |
| **Form designer**    | `/forms`, `/forms/:id` | Unchanged                                                                                                                                                                                                                | Unchanged                                                                                                                                                                                                                                     |
| **Team & roles**     | `/users`               | `worker` added to the role picker, with the label "Worker: sees only their own visits"                                                                                                                                   | Invite, change role, deactivate. Deactivating a Worker who still has Scheduled visits shows those visits so they can be reassigned.                                                                                                           |

### 4.2 Worker view

On login, a `worker` goes straight to **My visits**. The sidebar shows only _My visits_ and their profile. Any other route goes to `/visits`, and the API refuses it anyway. The view is mobile-first, because it's used on site.

| Screen        | Route                      | Contents                                                                                                                | Actions                                       |
| ------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **My visits** | `/visits` (scoped to self) | Overdue · Today · Upcoming · Done (last 30 days). Cards: time, customer, postcode, service.                             | Open                                          |
| **Visit**     | `/visits/:id`              | Customer name, **tap-to-call**, **open in Maps** (from address + postcode), service, Owner's brief, notes on this visit | Add note · **Mark done** (remarks\*, confirm) |

---

## 5. API outline

All admin routes sit under `/admin/v1` and require a portal JWT. Mutations send the row's `version`, and a mismatch returns `409 VERSION_CONFLICT` (existing convention). Breaking a state rule returns `409 INVALID_TRANSITION`.

### 5.1 Public (website)

| Method   | Path                                                                        | Purpose                                                                                                                                                                              | Status                              |
| -------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| GET      | `/public/v1/forms/:key`                                                     | Published quotation form schema                                                                                                                                                      | exists                              |
| POST     | `/public/v1/forms/:key/uploads`                                             | Upload a photo, returns its path                                                                                                                                                     | exists                              |
| POST     | `/public/v1/forms/:key/submissions`                                         | Creates a **quotation** (`new`) and queues `quotation.submitted`                                                                                                                     | exists, rewritten for the new table |
| POST     | `/public/v1/leads`                                                          | Contact form or callback. Creates or merges a **lead** and queues `lead.created`. Body: `kind`, `fullName`, `email?`, `phone?`, `postcode?`, `message?`, `service?`, honeypot fields | exists, `quote_form` kind removed   |
| ~~GET~~  | ~~`/public/v1/availability`~~                                               |                                                                                                                                                                                      | **removed**                         |
| ~~POST~~ | ~~`/public/v1/bookings`, `…/:reference/cancel`, `…/:reference/reschedule`~~ |                                                                                                                                                                                      | **removed**                         |
| ~~POST~~ | ~~`/public/v1/quote-requests`, `…/email-estimate`~~                         |                                                                                                                                                                                      | **removed** if D1 is accepted       |

### 5.2 Quotations (Owner)

| Method | Path                                 | Body                                                             | Result                                             |
| ------ | ------------------------------------ | ---------------------------------------------------------------- | -------------------------------------------------- |
| GET    | `/quotations`                        | `?status&q&cursor&limit`                                         | Page of summaries                                  |
| GET    | `/quotations/status-counts`          |                                                                  | `{new, scheduled, rejected, expired}`              |
| GET    | `/quotations/:id`                    |                                                                  | Quotation + form version schema + visit + activity |
| GET    | `/quotations/:id/attachments/:index` |                                                                  | Signed URL redirect                                |
| POST   | `/quotations/:id/activity`           | `{kind: note\|call\|email, body}`                                | Activity row                                       |
| POST   | `/quotations/:id/schedule-visit`     | `{version, dueDate, dueTime?, assigneeId, brief?, addressLine?}` | `201 {quotation, visit}`                           |
| POST   | `/quotations/:id/reject`             | `{version, remarks}`                                             | Quotation                                          |
| POST   | `/quotations/:id/expire`             | `{version}`                                                      | Quotation                                          |
| DELETE | `/quotations/:id`                    | `?version`                                                       | 204. Only for New without a visit.                 |

### 5.3 Leads (Owner)

| Method | Path                             | Body                                                                         | Result                                     |
| ------ | -------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------ |
| GET    | `/leads`                         | `?status&source&q&cursor&limit`                                              | Page                                       |
| GET    | `/leads/status-counts`           |                                                                              | Counts                                     |
| GET    | `/leads/:id`                     |                                                                              | Lead + visit + activity                    |
| POST   | `/leads`                         | `{fullName, email?, phone?, postcode?, message?, serviceId?, serviceLabel?}` | `201` lead (`source=manual`)               |
| PATCH  | `/leads/:id`                     | `{version, fullName?, email?, phone?, postcode?, serviceId?}`                | Lead                                       |
| POST   | `/leads/:id/activity`            | `{kind: note\|call\|email, body}`                                            | Activity (`call` sets `last_contacted_at`) |
| POST   | `/leads/:id/mark-contacted`      | `{version, note?}`                                                           | Lead                                       |
| POST   | `/leads/:id/mark-not-interested` | `{version, reason?}`                                                         | Lead                                       |
| POST   | `/leads/:id/schedule-visit`      | `{version, dueDate, dueTime?, assigneeId, brief?, addressLine?}`             | `201 {lead, visit}`                        |
| DELETE | `/leads/:id`                     | `?version`                                                                   | 204. Only for New without a visit.         |

### 5.4 Visits (Owner and Worker)

| Method | Path                   | Who                                                                                    | Body / notes                                                                                                                                       |
| ------ | ---------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/visits`              | Owner: all, with `?assigneeId`. Worker: always their own, and `assigneeId` is ignored. | `?status&from&to&cursor`                                                                                                                           |
| GET    | `/visits/:id`          | Owner, or the assignee                                                                 | Someone else's visit returns **404, not 403**, so its existence isn't revealed                                                                     |
| PATCH  | `/visits/:id`          | Owner, while Scheduled                                                                 | `{version, dueDate?, dueTime?, assigneeId?, brief?, addressLine?, postcode?, phone?}`. A reassignment queues `visit.assigned` to the new assignee. |
| POST   | `/visits/:id/complete` | Assignee or Owner, while Scheduled                                                     | `{version, remarks}`                                                                                                                               |
| POST   | `/visits/:id/activity` | Assignee or Owner                                                                      | `{body}`                                                                                                                                           |
| GET    | `/visits/assignees`    | Owner                                                                                  | Active Workers and Owners for the picker                                                                                                           |

### 5.5 Other

| Method | Path             | Change                                                                              |
| ------ | ---------------- | ----------------------------------------------------------------------------------- |
| GET    | `/me`            | Returns `role`, which the portal uses to send Workers to `/visits`                  |
| GET    | `/notifications` | Booking kinds removed. `visit_completed` added (Owner sees when a Worker finishes). |

**Outbox topics**: keep `quotation.submitted` and `lead.created`. Add `visit.assigned`, which emails the assignee, and `visit.completed`, which notifies the Owner. Remove `appointment.*`, `quotation.status_changed`, `quotation.assigned`, `lead.assigned` and `estimate.emailed` (the last only if D1 is accepted).

---

## 6. Migration notes

> **As built:** the migration does not destroy the old sales data. The old tables, plus the outbox events,
> notifications and audit rows that belong to them, move to a private `sales_archive` schema that only the
> database owner can read. The app starts clean; the history stays recoverable. Drop it when no longer
> needed: `drop schema sales_archive cascade;`. This replaces the separate production backup and the D4 purge.

### 6.1 Before running anything

1. **Back up**: `pg_dump --data-only -t 'public.(leads|quotations|quotation_items|activity_notes|appointments|availability_slots)'` from production, plus a copy of the `quotation-uploads` bucket. Keep it off the server for an agreed period, then delete it.
2. Get confirmation from Ian that the current sales data can be discarded. The production database was set up on 2026-12-01 and should hold little more than test data.
3. Deploy the backend, migration and portal **together**. The old API will fail against the new schema.

### 6.2 Migration `20261203000012_sales_revamp.sql` (one transaction)

**Remove the old pipeline**

1. Drop the triggers `quotations_sync_lead`, `appointments_sync_lead`, `leads_guard_status`, `quotations_guard_pipeline` and `appointments_guard_quotation`.
2. Drop the functions `app.sync_lead_pipeline(uuid)`, `app.sync_lead_pipeline_trigger()`, `app.guard_lead_status()`, `app.guard_quotation_pipeline()`, `app.guard_appointment_quotation()`, `app.claim_slot(uuid)` and `app.release_slot(uuid)`.

**Remove Booking and wipe sales data**

3. `drop table public.appointments, public.availability_slots, public.quotation_items, public.activity_notes, public.quotations, public.leads cascade;`
4. `drop sequence public.appointment_reference_seq, public.quotation_reference_seq;`
5. `drop type public.appointment_status, public.quotation_status, public.lead_status, public.lead_source;`
6. Outbox: `delete from public.outbox_events where aggregate_type in ('lead','quotation','appointment');`
7. Notifications: delete `admin_notifications` (and their state rows) whose kind is a booking, lead or quotation kind. Change the `kind` check to `('callback','enquiry','lead','quotation','visit_completed','review')`. Rewrite `app.admin_notification_for()` without the `appointment.*` branches and with a `visit.completed` branch.
8. **(D4)** `delete from public.audit_logs where table_name in (…dropped tables…)`. This runs as the migration owner, because the revoke only applies to the API and portal roles. Check first that `audit_logs` has no trigger blocking deletes.
9. Storage: run `pnpm --filter @nxtgen/backend sales:wipe-uploads --yes` after the migration. Supabase refuses deleting `storage.objects` rows in SQL, so the script uses the Storage API (dry run without `--yes`). The bucket is kept.

**Create the new schema**

10. `insert into public.roles` the `worker` row (rank 5).
11. Create the enums, then `quotations`, `leads`, `scheduled_visits` and `sales_activity` with the constraints and indexes from §2, plus new sequences for `Q-`, `L-` and `V-` references.
12. Install `app.install_row_triggers` and `app.install_audit(…, 'admin_only')` on the three main tables, and the state-guard and activity triggers from §2.8.
13. Set up RLS and grants as in §2.9, starting from `revoke all`.
14. `quotation_form_fields.maps_to`: add `address_line` to its check.

**Kept untouched**: `quotation_forms`, `quotation_form_fields`, `quotation_form_versions`, `services`, `service_areas`, the reviews and CMS tables, and `quote_estimator` (dropped only in a later clean-up if D1 is accepted).

### 6.3 Code removal (Booking and old pipeline)

| Layer                | Remove / change                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend: Booking     | `modules/bookings.module.ts`, `application/bookings/*`, `domain/bookings/*` (`booking-policy` + spec), `infrastructure/persistence/repositories/kysely-booking.repository.ts`, `presentation/controllers/admin/bookings.controller.ts`; the availability and booking routes in `public/public-engagement.controller.ts`; `appointment.*` templates in `infrastructure/messaging/notification-templates.ts`; the manage-token hashing in `ports/hasher.port.ts` if bookings were its only user |
| Backend: pipeline    | `pipeline.module.ts` and `admin/pipeline.controller.ts` are replaced by the new schedule-visit routes. Drop `PIPELINE_RULE` handling from `api-exception.filter.ts` and the nightly quotation expiry in the quotation repository and outbox worker.                                                                                                                                                                                                                                           |
| Backend: other users | `kysely-dashboard.reader.ts` (booking tiles), `services.controller.ts` (`upcomingAppointments` in the deactivate check), `domain/statistics/statistic.ts`, `db.types.ts` (regenerate)                                                                                                                                                                                                                                                                                                         |
| Backend: new         | `application/visits/*`, `domain/visits/*`, `kysely-visit.repository.ts`, `admin/visits.controller.ts`, and rewritten quotation and lead use-cases and controllers                                                                                                                                                                                                                                                                                                                             |
| Admin portal         | Delete `features/bookings/*` and `features/pipeline/pipeline.tsx`. Remove the Bookings entry in `app/nav.ts` and its route in `app/router.tsx`. Remove booking kinds from `layout/Notifications.tsx` and the booking parts of `DashboardPage`, `StatisticsPage`, `ServiceEditPage`, `LeadsPage` and `LeadDetailPage`. Add `features/visits/*` and a Worker layout.                                                                                                                            |
| Contract + website   | Regenerate `landing-page-contract` (`pnpm contract:generate`), which drops the booking endpoints. If D1 is accepted, `/get-a-quote` renders the published form instead of the `QuoteWizard`.                                                                                                                                                                                                                                                                                                  |
| Shared types         | `packages/shared-types/src/pipeline.ts` (+ test) is replaced by `sales.ts` (status enums and transition tables). Add `worker` to `ADMIN_ROLES` and `ROLE_RANK` in `enums.ts`.                                                                                                                                                                                                                                                                                                                 |
| Seeds and tests      | `supabase/seed.sql` and `seed-content.sql`: remove appointments and slots, add sample visits. Delete `supabase/tests/sales_pipeline.test.sql` and replace it with `sales_revamp.test.sql` (transitions, RLS, Worker isolation). Rewrite `test/pipeline.e2e.mjs` and `sales.e2e.mjs`, and remove the double-booking case from `critical-flows.e2e.mjs`.                                                                                                                                        |
| Docs                 | `BUSINESS-RULES.md` (#8 slot capacity, #20 pipeline sync), `ARCHITECTURE.md` (booking references), and a new ADR recording the two-role model                                                                                                                                                                                                                                                                                                                                                 |

### 6.4 Tests that must pass before release

- A Worker sees only their own visits, through both the API and direct PostgREST. They get **zero rows** from `quotations` and `leads`, and 404 for another Worker's visit.
- A Worker can't change a visit's date, assignee or brief, or a Done visit.
- Every transition not shown in §3 is rejected by the database, not just the API.
- Reject without remarks and Done without remarks both fail at the database.
- Schedule visit is atomic: if the visit insert fails, the quotation or lead stays New.
- Completing a visit writes its remarks to both the visit and the source timeline.
- Booking routes return 404, and the regenerated contract has no booking operations.
