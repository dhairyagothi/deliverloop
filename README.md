# DeliverLoop 🚚
### Intelligent NDR Recovery & Delivery Automation Platform

<p align="center">
  <b>Turn Failed Deliveries Into Successful Deliveries.</b>
  <br/>
  An AI-powered, multilingual delivery recovery platform that autonomously engages customers, resolves Non-Delivery Reports (NDRs), and synchronizes delivery outcomes with Transport Management Systems (TMS).
</p>

<p align="center">
  <img src="https://img.shields.io/badge/AI-Powered-8B5CF6?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Multilingual-English%20%7C%20Hindi%20%7C%20Hinglish%20%7C%20Tamil-0EA5E9?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Architecture-Event--Driven-10B981?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Platform-Logistics%20Automation-F59E0B?style=for-the-badge" />
</p>

<p align="center">
  <a href="#-overview">Overview</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-ai-agent">AI Agent</a> •
  <a href="#-tms-integration">TMS Integration</a> •
  <a href="#-operations-console">Dashboard</a> •
  <a href="#-evaluation">Evaluation</a>
</p>

---

## 📌 Overview

Failed deliveries are one of the biggest operational challenges in the D2C logistics ecosystem.

When a delivery attempt fails because a customer is unavailable, an address is incorrect, or the customer refuses the order, the shipment generates a **Non-Delivery Report (NDR)**.

Without timely resolution, these shipments can turn into Returns to Origin (RTO), resulting in additional logistics costs, delayed deliveries, and poor customer experiences.

DeliverLoop addresses this problem through an intelligent agent that automatically communicates with customers, understands the reason for delivery failure, collects the required information, and updates the shipment status in the connected Transport Management System.

### The Problem

| Business Metric | Impact |
|---|---|
| Delivery failure rate | Approximately 18% of COD orders fail on the first attempt |
| Cost per RTO | ₹150–₹200 per returned shipment |
| Existing resolution process | Primarily manual customer calling |
| Operational challenge | Delayed customer responses and repetitive coordination |
| Business objective | Reduce preventable RTOs and improve delivery recovery |

### The Solution

DeliverLoop automates the NDR resolution lifecycle:

- Detects failed delivery events from the TMS.
- Initiates contextual customer conversations.
- Understands customer intent in English, Hindi, Hinglish, and Tamil.
- Collects structured delivery preferences and address corrections.
- Validates delivery information before taking action.
- Performs idempotent TMS write-backs.
- Tracks every interaction through a shipment-level event timeline.
- Provides an operations dashboard for monitoring and human intervention.

> **Core principle:** A conversation is not considered resolved merely because the AI sends a message. Resolution requires a valid outcome and the corresponding operational action.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🤖 AI-powered NDR resolution | Context-aware conversations based on delivery failure reasons |
| 🌐 Multilingual communication | English, Hindi, Hinglish, and Tamil |
| 💬 Customer chat interface | WhatsApp-style conversational experience |
| 📦 Real-time shipment integration | Fetches NDR records and updates shipment outcomes through TMS APIs |
| 🔁 Reliable API operations | Retries, exponential backoff, rate limiting, and idempotency |
| 📍 Address correction | Collects corrected addresses, landmarks, and pincodes |
| 🗓️ Delivery rescheduling | Collects customer-preferred delivery slots |
| 💳 Payment preference | Handles prepaid conversion requests where supported |
| ⏰ Automated reminders | Sends one reminder when a customer does not respond |
| 🧑‍💻 Human takeover | Allows operations teams to intervene in conversations |
| 📊 Operations dashboard | Monitors shipment recovery, resolution rates, and operational performance |
| 🧾 Shipment timeline | Maintains an auditable history of NDR events and actions |
| 🔐 Safety controls | PII masking, opt-out handling, and controlled agent actions |

---

## 🏗️ Architecture

DeliverLoop follows a modular, event-driven architecture that separates shipment ingestion, agent orchestration, customer communication, operational execution, and monitoring.

### High-Level System Architecture

```mermaid
flowchart TB
    TMS["Transport Management System<br/>TMS Sandbox"]

    subgraph BACKEND["DeliverLoop Backend"]
        ING["NDR Event Ingestion<br/>Webhook / Polling"]
        QUEUE["Event Processing<br/>Queue / Worker"]
        ORCH["Agent Orchestrator"]
        
        subgraph AGENT["AI Agent Layer"]
            CTX["Context Builder"]
            LANG["Language & Intent Detection"]
            REASON["NDR Reason Classifier"]
            LLM["LLM Response &<br/>Structured Extraction"]
            VALID["Outcome Validator"]
            POLICY["Action & Safety Policy"]
        end

        EXEC["Action Executor"]
        CLIENT["TMS API Client"]
        DB[("PostgreSQL Database")]
        TIMELINE["Shipment Timeline & Audit Events"]
    end

    subgraph CHANNEL["Customer Communication"]
        CHAT["WhatsApp-Style Web Chat"]
        CUSTOMER["Customer"]
        REMINDER["Reminder Service"]
    end

    subgraph OPS["Operations Console"]
        DASH["Analytics Dashboard"]
        SHIP["Shipment Management"]
        CONV["Conversation Viewer"]
        TAKE["Human Takeover"]
    end

    TMS --> ING
    ING --> QUEUE
    QUEUE --> ORCH
    ORCH --> CTX
    CTX --> LANG
    LANG --> REASON
    REASON --> LLM
    LLM --> VALID
    VALID --> POLICY
    POLICY --> EXEC

    EXEC --> CLIENT
    CLIENT --> TMS

    ORCH <--> CHAT
    CHAT <--> CUSTOMER
    REMINDER --> CHAT

    ORCH --> DB
    EXEC --> DB
    DB --> TIMELINE
    TIMELINE --> DASH
    DB --> SHIP
    DB --> CONV
    TAKE <--> ORCH

    style TMS fill:#2563eb,color:#fff
    style ORCH fill:#7c3aed,color:#fff
    style DB fill:#0f766e,color:#fff
    style CHAT fill:#0891b2,color:#fff
```

### Architecture Components

| Component | Responsibility |
|---|---|
| NDR Ingestion | Retrieves new failed-delivery events from the TMS |
| Event Processor | Validates, deduplicates, and processes incoming events |
| Agent Orchestrator | Manages conversation lifecycle and agent state |
| Context Builder | Builds shipment-specific context while masking sensitive data |
| Language Detector | Identifies English, Hindi, Hinglish, or Tamil |
| Intent Classifier | Identifies customer intent and requested actions |
| Outcome Validator | Validates slots, pincodes, addresses, and required fields |
| Policy Engine | Determines which actions are permitted |
| Action Executor | Executes approved operational actions |
| TMS Client | Communicates with the external TMS reliably |
| Database | Stores shipments, conversations, outcomes, and events |
| Reminder Service | Sends a single reminder when eligible |
| Operations Console | Enables monitoring, analytics, and human intervention |

---

## 🔄 End-to-End Workflow

```mermaid
sequenceDiagram
    autonumber
    participant TMS as TMS
    participant API as DeliverLoop API
    participant Agent as AI Agent
    participant Customer
    participant DB as Database
    participant Ops as Operations Console

    TMS->>API: New NDR event
    API->>DB: Store shipment and NDR
    API->>Agent: Start recovery workflow
    Agent->>DB: Load shipment context
    Agent->>Customer: Send localized opening message

    Customer->>Agent: Customer response
    Agent->>Agent: Detect language and intent
    Agent->>Agent: Extract structured outcome
    Agent->>Agent: Validate required information

    alt Information incomplete
        Agent->>Customer: Ask follow-up question
        Customer->>Agent: Provide missing information
    else Information valid
        Agent->>Agent: Apply action policy
        Agent->>TMS: Execute idempotent write-back
        TMS-->>Agent: Operation result
        Agent->>DB: Save outcome and timeline
        Agent->>Customer: Confirm resolution
    end

    Agent->>Ops: Update operational status
    Ops->>Ops: Display conversation and timeline
```

### Example: Failed Delivery Recovery

**Scenario:** A COD shipment fails because the customer is unavailable.

**1. NDR received**

```json
{
  "awb": "DL12345678",
  "ndr_reason": "CUSTOMER_UNAVAILABLE",
  "payment_mode": "COD",
  "status": "NDR"
}
```

**2. Agent initiates a conversation**

> Hello! We attempted to deliver your order but could not reach you. Would you like to schedule another delivery attempt?

**3. Customer responds**

> Haan, kal shaam ko bhej dena.

**4. Agent extracts a structured outcome**

```json
{
  "intent": "RESCHEDULE_DELIVERY",
  "language": "HINGLISH",
  "outcome": "REATTEMPT_REQUESTED",
  "preferred_date": "2026-12-23",
  "preferred_slot": "EVENING",
  "confidence": 0.96
}
```

*Illustrative example. Actual confidence and date values must be produced by the implementation and validated against the operating environment.*

**5. Outcome validation**

The system checks:
- Whether the requested slot is supported.
- Whether required information is available.
- Whether the shipment remains eligible for rescheduling.
- Whether the action is permitted by the brand's configuration.

**6. TMS write-back**

The Action Executor sends the corresponding reschedule operation to the TMS.

**7. Confirmation**

> Bilkul! Aapki delivery kal evening ke liye reschedule kar di gayi hai.

**8. Timeline updated**

The shipment timeline records the NDR, customer response, extracted preference, write-back attempt, and operation result.

---

## 🤖 AI Agent

DeliverLoop uses an orchestrated conversational agent rather than an unrestricted chatbot.

The LLM handles natural-language understanding and response generation. A deterministic workflow and policy layer controls operational decisions and external API actions.

### NDR Reason-Based Conversation Handling

| NDR Reason | Agent Behaviour | Expected Outcome |
|---|---|---|
| Customer unavailable | Ask for preferred delivery time | Reattempt scheduled |
| Wrong address | Collect corrected address and pincode | Address updated |
| Customer did not order | Clarify and verify customer intent | Appropriate refusal or escalation |
| Customer refused | Politely understand refusal | RTO/refusal recorded where permitted |
| Customer unreachable | Initiate conversation and send one reminder | Response or unresolved status |

### Supported Languages

| Language | Example |
|---|---|
| English | "Please reschedule my delivery for tomorrow." |
| Hindi | "कृपया मेरी डिलीवरी कल कर दीजिए।" |
| Hinglish | "Kal evening mein delivery kar dena." |
| Tamil | "நாளை மாலை டெலிவரி செய்யுங்கள்." |

The agent should preserve the customer's language throughout the interaction and handle language switching naturally.

### Structured Outcome Extraction

All customer messages are mapped to validated structured outcomes.

Example:

```json
{
  "awb": "DL12345678",
  "intent": "ADDRESS_UPDATE",
  "language": "ENGLISH",
  "entities": {
    "address": "12 MG Road, Vijay Nagar",
    "pincode": "452010",
    "landmark": "Near City Mall"
  },
  "outcome_status": "PENDING_VALIDATION",
  "required_fields_complete": true
}
```

### Agent Decision Pipeline

```mermaid
flowchart TD
    A["Incoming Customer Message"] --> B["PII Masking"]
    B --> C["Language Detection"]
    C --> D["Intent Classification"]
    D --> E["Contextual Response Generation"]
    E --> F["Structured Information Extraction"]
    F --> G["Validate Required Fields"]
    G --> H{"Valid & Complete?"}
    H -->|No| I["Ask Follow-up Question"]
    I --> A
    H -->|Yes| J["Policy Validation"]
    J --> K{"Action Permitted?"}
    K -->|No| L["Escalate or Explain Limitation"]
    K -->|Yes| M["Execute TMS Action"]
    M --> N["Verify Operational Result"]
    N --> O["Record Timeline"]
    O --> P["Confirm to Customer"]
```

### Safety and Conversation Rules

- Never execute an operational action solely because the LLM generated a response.
- Validate extracted data before making changes.
- Never promise refunds, discounts, or compensation.
- Close conversations politely after refusal or abusive behaviour.
- Handle unrelated messages without losing shipment context.
- Process `STOP` as an opt-out command and prevent subsequent automated outreach.
- Send only one reminder for an eligible unanswered conversation.
- Offer human intervention for ambiguous or unsupported situations.

---

## 🔌 TMS Integration

The TMS is the operational source of truth for shipment status and delivery actions.

DeliverLoop integrates with the TMS using a dedicated API client that handles unreliable network conditions and external service constraints.

### Integration Capabilities

| Capability | Implementation Approach |
|---|---|
| NDR retrieval | Webhook ingestion or scheduled polling |
| Pagination | Cursor/page-based pagination as supported by the TMS |
| Rate limiting | Shared request limiter capped at 30 requests per minute |
| Retries | Bounded retries for transient failures |
| Backoff | Exponential backoff with jitter |
| Idempotency | Stable operation keys and duplicate-operation prevention |
| Timeouts | Explicit connection and request timeouts |
| Write verification | Reconciliation after uncertain responses |
| Error handling | Structured errors and operational logging |

### Reliable Write-back Strategy

A critical scenario occurs when the TMS successfully processes a write request but the response is lost.

To prevent duplicate reschedules, DeliverLoop uses an idempotent operation workflow.

```mermaid
flowchart TD
    A["Create Operational Action"] --> B["Generate Stable Idempotency Key"]
    B --> C["Check Existing Action"]
    C --> D{"Already Completed?"}
    D -->|Yes| E["Return Existing Result"]
    D -->|No| F["Send TMS Request"]
    F --> G{"Response Received?"}
    G -->|Success| H["Persist Success"]
    G -->|Failure or Timeout| I["Check TMS Current State"]
    I --> J{"Action Already Applied?"}
    J -->|Yes| H
    J -->|No| K["Retry with Same Operation Identity"]
    K --> F
    H --> L["Append Timeline Event"]
```

The implementation should not assume that a timeout means the operation failed.

Where supported, the same idempotency key must be reused for every retry. Where the TMS does not offer native idempotency, DeliverLoop must reconcile the existing shipment state before retrying.

### Operational Reliability

- Never silently discard failed TMS requests.
- Persist pending actions for recovery.
- Keep retry counts and failure reasons.
- Prevent concurrent duplicate operations for the same shipment and action.
- Reconcile uncertain writes instead of blindly resubmitting them.

---

## 🗄️ Data Model

DeliverLoop uses a relational data model to preserve shipment state, conversation history, operational outcomes, and auditability.

### Entity Relationship Diagram

```mermaid
erDiagram
    BRANDS ||--o{ SHIPMENTS : manages
    SHIPMENTS ||--o{ NDR_EVENTS : generates
    SHIPMENTS ||--o{ CONVERSATIONS : has
    CONVERSATIONS ||--o{ MESSAGES : contains
    SHIPMENTS ||--o{ OUTCOMES : produces
    SHIPMENTS ||--o{ TIMELINE_EVENTS : records
    SHIPMENTS ||--o{ OPERATIONAL_ACTIONS : triggers
    BRANDS ||--o{ BRAND_CONFIGS : configures
    CONVERSATIONS ||--o| HUMAN_TAKEOVERS : escalates_to

    BRANDS {
        uuid id PK
        string name
        string status
        timestamp created_at
    }

    SHIPMENTS {
        uuid id PK
        uuid brand_id FK
        string awb UK
        string payment_mode
        string shipment_status
        string ndr_reason
        timestamp updated_at
    }

    NDR_EVENTS {
        uuid id PK
        uuid shipment_id FK
        string event_type
        string reason
        jsonb payload
        timestamp created_at
    }

    CONVERSATIONS {
        uuid id PK
        uuid shipment_id FK
        string status
        string language
        string assigned_to
        timestamp started_at
        timestamp closed_at
    }

    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        string sender
        text content
        timestamp created_at
    }

    OUTCOMES {
        uuid id PK
        uuid shipment_id FK
        string outcome_type
        jsonb structured_data
        string validation_status
        timestamp created_at
    }

    TIMELINE_EVENTS {
        uuid id PK
        uuid shipment_id FK
        string event_type
        jsonb metadata
        timestamp created_at
    }

    OPERATIONAL_ACTIONS {
        uuid id PK
        uuid shipment_id FK
        string action_type
        string idempotency_key UK
        string status
        integer retry_count
        timestamp created_at
    }

    BRAND_CONFIGS {
        uuid id PK
        uuid brand_id FK
        jsonb configuration
        timestamp updated_at
    }

    HUMAN_TAKEOVERS {
        uuid id PK
        uuid conversation_id FK
        string operator_id
        string status
        timestamp created_at
    }
```

### Core Data Objects

- **Brands:** Tenant-level configuration and access boundaries.
- **Shipments:** Shipment identity, payment information, current delivery state, and NDR reason.
- **NDR Events:** Immutable records of incoming delivery failure events.
- **Conversations:** Customer interaction lifecycle and language state.
- **Messages:** Individual customer and agent messages.
- **Outcomes:** Structured, validated resolution information.
- **Operational Actions:** Write-back state, idempotency keys, and retry tracking.
- **Timeline Events:** Chronological operational history.
- **Brand Configurations:** Brand-specific languages, tone, and permitted actions.

Sensitive information should be protected through appropriate encryption, access controls, and retention policies.

---

## 📊 Operations Console

The operations console provides a centralized interface for Dellivery's operations team to monitor shipments and intervene whenever automated recovery needs assistance.

### Dashboard Modules

| Module | Features |
|---|---|
| Overview | Total NDRs, contacted shipments, resolved cases, and recovery metrics |
| Shipment Management | Search, filter, and inspect shipments |
| Conversation Viewer | Complete customer-agent conversation history |
| Shipment Timeline | Chronological shipment events and operational actions |
| Human Takeover | Allow an operator to take over an active conversation |
| Analytics | Recovery performance and resolution trends |

### Suggested Dashboard Layout

```text
┌──────────────────────────────────────────────────────────────┐
│ DeliverLoop                       Operations Console   Admin │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Total NDRs     Contacted      Resolved       Rescued        │
│     2,000         1,450          820            610           │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  Shipment Recovery                                            │
│                                                              │
│  Search AWB [____________]   Status [All ▼]  Reason [All ▼]  │
│                                                              │
│  AWB          NDR Reason       Status          Action         │
│  DL12345678   Unavailable      Resolved        View           │
│  DL12345679   Wrong Address    In Progress     View           │
│  DL12345680   Customer Refusal Escalated       Take Over      │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  Recovery Performance                                         │
│                                                              │
│  Rescue Rate     Resolution Time     Contact Rate             │
│  [ Analytics and trend charts ]                               │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

*Illustrative layout, not a screenshot of the deployed application.*

### Human Takeover

Human takeover is available for:
- Ambiguous customer intent.
- Repeated validation failures.
- Unsupported customer requests.
- Customer complaints and escalation.
- Operational failures requiring manual investigation.

The system should prevent automated and manual operators from executing conflicting actions simultaneously.

---

## 📈 Business Metrics

DeliverLoop focuses on measurable improvements in delivery recovery rather than chatbot engagement alone.

| Metric | Definition |
|---|---|
| Total NDRs | Total unique shipments receiving an NDR event |
| Contact Rate | Successfully contacted customers / eligible NDR shipments |
| Resolution Rate | Resolved NDR shipments / contacted shipments |
| Recovery Rate | NDR shipments with an accepted recovery action / eligible NDR shipments |
| Confirmed Rescue Rate | Previously failed shipments subsequently delivered / eligible NDR shipments |
| Reattempt Success Rate | Successful deliveries after a reattempt / completed reattempts |
| Average Resolution Time | Average time between NDR receipt and resolution |
| RTO Rate | Shipments returned to origin / eligible shipments |
| Cost per Rescue | Total recovery operating cost / confirmed rescued shipments |

**Important distinction:** An accepted reschedule is a recovery action, not proof of successful delivery. Confirmed rescue should only be reported after delivery status is verified.

### Business Impact

The business objective is to prevent avoidable returns and reduce manual operational effort.

For each genuinely prevented RTO, the estimated logistics cost avoided is ₹150–₹200.

```text
Estimated RTO Cost Avoided

= Confirmed Prevented RTOs × Average RTO Cost
```

---

## 🔐 Security & Safety

Customer privacy and operational correctness are first-class design requirements.

| Area | Safeguard |
|---|---|
| PII Protection | Mask sensitive information before sending context to the LLM |
| Logging | Avoid logging raw phone numbers and full addresses |
| Authentication | Secure operator and API access |
| Authorization | Role-based access to operational features |
| Tenant Isolation | Restrict shipment access by brand/tenant |
| Opt-out | Permanently suppress automated outreach after STOP |
| AI Safety | Validate model outputs before operational execution |
| Action Control | Execute only explicitly permitted operations |
| Auditability | Preserve operational actions and timeline events |
| Secrets | Store API keys in environment variables or a secret manager |

DeliverLoop does not authorize the AI agent to independently offer refunds, discounts, or compensation.

---

## 🧪 Evaluation

DeliverLoop is designed to support automated evaluation through the challenge's required conversation endpoints.

### Evaluation Endpoint 1: Start Conversation

```http
POST /api/eval/conversations
Content-Type: application/json
```

Request:

```json
{
  "awb": "DL12345678",
  "tms_api_key": "YOUR_TMS_API_KEY"
}
```

Response:

```json
{
  "conversation_id": "conv_123",
  "messages": [
    {
      "text": "Hello! We attempted to deliver your order..."
    }
  ]
}
```

Expected behaviour:
1. Authenticate against the supplied TMS sandbox key.
2. Retrieve the shipment's NDR information.
3. Identify its delivery failure reason.
4. Initialize the correct conversation workflow.
5. Return the opening agent messages.

### Evaluation Endpoint 2: Customer Message

```http
POST /api/eval/conversations/{id}/messages
Content-Type: application/json
```

Request:

```json
{
  "text": "Kal shaam ko delivery kar dena."
}
```

Response:

```json
{
  "messages": [
    {
      "text": "Bilkul! Aapki delivery kal evening ke liye reschedule kar di gayi hai."
    }
  ]
}
```

Expected behaviour:
1. Receive the customer message.
2. Detect language and intent.
3. Extract the appropriate structured outcome.
4. Validate the information.
5. Execute any permitted TMS write-back.
6. Persist conversation and timeline events.
7. Return agent replies after processing and write-back complete.

**Compatibility requirement:** Both routes, HTTP methods, request fields, and response structures must remain exactly as specified.

The evaluation routes should be enabled through an environment flag and must not expose unrestricted production functionality.

### Evaluation Scenarios

| Scenario | Expected Result |
|---|---|
| English reschedule | Correct delivery slot extracted |
| Hindi reschedule | Correct intent and outcome |
| Hinglish reschedule | Correct structured information |
| Tamil conversation | Appropriate language response |
| Wrong address | Correct address and pincode collected |
| Incomplete information | Agent requests missing fields |
| Customer refusal | Correct refusal handling |
| Customer abuse | Polite conversation closure |
| STOP | Automated outreach suppressed |
| No response | Exactly one eligible reminder |
| Duplicate request | No duplicate operational action |
| Lost TMS response | Reconciliation before retry |
| Invalid pincode | Address update rejected or escalated |

### Evaluation Harness

The supplied 300 sample conversations can be used to measure:

- Intent classification accuracy.
- Language detection accuracy.
- Structured field extraction accuracy.
- Outcome classification accuracy.
- Invalid action rate.
- TMS write-back success.
- Duplicate action prevention.
- Conversation completion rate.

---

## 🛠️ Technology Stack

The following is the proposed reference stack. The final list should reflect the technologies actually present in the repository.

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | Next.js / React | Customer chat and operations dashboard |
| Backend | Node.js + Express | REST APIs and orchestration |
| Database | PostgreSQL | Persistent operational data |
| AI | LLM API | Language understanding and structured extraction |
| Agent Logic | Deterministic state machine | Conversation and action control |
| Integration | TMS REST API | Shipment retrieval and write-back |
| Styling | Tailwind CSS | Responsive interface |
| Validation | Schema validation library | Validate structured outcomes |
| Testing | Jest / Vitest / Supertest | Backend and API testing |
| Deployment | Configurable hosting | Public application deployment |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- npm or pnpm
- PostgreSQL
- A TMS sandbox API key
- An LLM API key, if using an external model provider

### 1. Clone the Repository

```bash
git clone https://github.com/dhairyagothi/deliverloop.git

cd deliverloop
```

### 2. Install Dependencies

```bash
npm install
npm install --prefix server
npm install --prefix client
npx --prefix server prisma generate
npx --prefix server prisma db push
```

### 3. Configure Environment Variables

Copy the root example environment file and add your sandbox credentials.

```env
NODE_ENV=development
PORT=5000
DATABASE_URL=file:./dev.db
TMS_BASE_URL=https://d1koyi9gmfyw6w.cloudfront.net
TMS_API_KEY=your_tms_api_key
APP_SECRET=replace_with_a_long_random_secret
GEMINI_API_KEY=
ENABLE_EVAL_ENDPOINTS=false
```

The local development database is SQLite. Production deployments can provide a PostgreSQL URL after switching the Prisma datasource provider.

### 4. Create a TMS Sandbox Tenant

Use the sandbox tenant creation endpoint:

```http
POST https://d1koyi9gmfyw6w.cloudfront.net/v1/sandbox/tenants
```

Follow the TMS documentation to obtain and configure the generated API key.

### 5. Start the Application

```bash
npm run dev:server
npm run dev:client
```

The server runs on `http://localhost:5000`. Vite serves the customer chat at the URL printed in the terminal (normally `http://localhost:5173`).

### 6. Access the Application
- Customer chat: `/chat`
- Operations dashboard: `/dashboard`
- Shipments: `/shipments`
- Conversations: `/conversations`

### Demo workflow

1. Sync or seed an NDR shipment in the local database.
2. Open `/chat`, enter the AWB, and start the conversation.
3. Choose the displayed buttons for rescheduling, address updates, prepaid, refusal/return, or STOP.
4. Confirm the final card only after reviewing the date, slot, or address.
5. Use the shipment timeline to verify the TMS write-back.

No demo login credentials are required in local development.

### Test commands

Run from the server directory:

```bash
npm test
npm run eval
```

The evaluation script is available from the repository root as `npm run eval`.

---

## 📁 Project Structure

Suggested repository organization:

```text
deliverloop/
│
├── apps/
│   ├── frontend/
│   │   ├── app/
│   │   │   ├── dashboard/
│   │   │   ├── shipments/
│   │   │   ├── conversations/
│   │   │   └── chat/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── lib/
│   │
│   └── backend/
│       ├── src/
│       │   ├── config/
│       │   ├── routes/
│       │   │   ├── shipments.routes.js
│       │   │   ├── conversations.routes.js
│       │   │   └── eval.routes.js
│       │   │
│       │   ├── controllers/
│       │   ├── services/
│       │   │   ├── tms/
│       │   │   ├── agent/
│       │   │   ├── conversation/
│       │   │   ├── outcome/
│       │   │   └── notification/
│       │   │
│       │   ├── middleware/
│       │   ├── workers/
│       │   ├── validators/
│       │   └── utils/
│       │
│       └── tests/
│
├── packages/
│   └── shared/
│
├── database/
│   ├── migrations/
│   └── seeds/
│
├── docs/
│   ├── discovery.md
│   └── architecture.md
│
├── tests/
│   ├── integration/
│   ├── evaluation/
│   └── fixtures/
│
├── .env.example
├── .gitignore
├── docker-compose.yml
├── ARCHITECTURE.md
├── README.md
└── package.json
```

*Adapt this structure to the actual repository. Do not document directories or features that have not been implemented.*

---

## ⚙️ Engineering Design Decisions

### 1. Deterministic Orchestration Over Unrestricted Autonomy

The AI agent interprets natural-language messages and extracts structured information. A deterministic orchestration layer manages conversation state, validation, and permitted actions.

This reduces the risk of hallucinated operational decisions.

### 2. TMS as the Source of Truth

Shipment state must be synchronized with the TMS. Local conversation state cannot independently establish that a delivery has been rescheduled or successfully completed.

### 3. Idempotent Operational Actions

Every external write operation should have a stable identity. Uncertain operations are reconciled before retrying to prevent duplicate reschedules or updates.

### 4. Persistent Conversation State

Conversation history and workflow state are stored persistently to support restarts, customer follow-ups, and human takeover.

### 5. Human-in-the-Loop Recovery

The system supports operator intervention when automated resolution is unsafe, incomplete, or unsupported.

### 6. Multi-Tenant Extensibility

Brand-level configuration allows different communication tones, supported languages, and permitted delivery actions without changing the core agent logic.



---

## 🔮 Future Enhancements

- Outbound AI voice calls for unanswered NDR conversations.
- Integration with external pincode serviceability providers.
- Native WhatsApp Business API integration.
- Additional Indian language support.
- Advanced delivery slot optimization.
- Predictive RTO risk scoring.
- Brand-level analytics and configurable agent policies.
- Automated reconciliation and recovery monitoring.

---

## 📋 Project Information

| Field | Details |
|---|---|
| Project | DeliverLoop |
| Category | Forward Deployed Engineering / AI Automation |
| Domain | Logistics Technology / D2C / Supply Chain |
| Primary Use Case | Non-Delivery Report Recovery |
| Communication | Multilingual conversational AI |
| Integration | Transport Management System |
| Target Users | Logistics Operations Teams and D2C Brands |

### Deployment

**Live Application:** [Add your deployed URL]

**GitHub Repository:** [https://github.com/dhairyagothi/deliverloop]

---

## 👨‍💻 Built With

DeliverLoop is developed as an engineering solution focused on reliable AI orchestration, operational automation, multilingual communication, and real-world logistics integration.

**The goal is simple: Recover more deliveries, reduce avoidable RTOs, and make logistics operations smarter.**

<p align="center">
  <b>DeliverLoop 🚚</b>
  <br/>
  <i>Every Failed Delivery Deserves Another Chance.</i>
</p>
