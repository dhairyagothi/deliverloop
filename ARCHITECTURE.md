# DeliverLoop — System Architecture

### Intelligent NDR Recovery & Delivery Automation Platform

> **Turn Failed Deliveries Into Successful Deliveries.**

DeliverLoop is an AI-powered, multilingual Non-Delivery Report (NDR) recovery platform designed to automate customer communication, resolve delivery failures, and synchronize recovery outcomes with a Transport Management System (TMS).

This document describes the system architecture, major components, data flow, agent orchestration, external integrations, persistence model, reliability mechanisms, security controls, deployment architecture, and engineering decisions.

---

# 1. System Overview

## 1.1 Problem Statement

Dellivery supports approximately 2,000 D2C brands. Around 18% of Cash-on-Delivery (COD) orders fail on the first delivery attempt due to issues such as:

- Customer unavailable or unreachable.
- Incorrect or incomplete delivery address.
- Customer denying that an order was placed.
- Customer refusing delivery.

These failed attempts generate Non-Delivery Reports (NDRs). When unresolved, shipments may eventually become Returns to Origin (RTO), costing brands approximately ₹150–₹200 per returned shipment.

The existing recovery process relies heavily on manual customer calls and operational coordination.

DeliverLoop automates this workflow through a multilingual conversational agent integrated with the TMS.

## 1.2 Solution

DeliverLoop follows an event-driven, service-oriented architecture.

The system:

1. Receives or retrieves NDR events from the TMS.
2. Identifies the shipment and its delivery failure reason.
3. Initiates a contextual customer conversation.
4. Understands customer intent in English, Hindi, Hinglish, or Tamil.
5. Collects and validates structured resolution information.
6. Executes only permitted operational actions.
7. Writes the outcome back to the TMS.
8. Records the complete operational timeline.
9. Provides an operations dashboard for monitoring and human intervention.

**Core architectural principle:** The LLM handles language understanding and response generation. The application controls business logic, state transitions, validation, permissions, and external operational actions.

A generated conversational response is never treated as proof that a shipment operation succeeded.

---

# 2. High-Level Architecture

DeliverLoop separates the application into five primary layers:

1. Integration Layer
2. Backend and Agent Orchestration Layer
3. Customer Communication Layer
4. Persistence and Operational Layer
5. Operations and Analytics Layer

## 2.1 Architecture Diagram

```mermaid
flowchart TB

    TMS["Dellivery TMS Sandbox"]

    subgraph INTEGRATION["1. Integration Layer"]
        ING["NDR Ingestion Service"]
        POLL["Polling / Webhook Handler"]
        CLIENT["TMS API Client"]
        LIMIT["Rate Limiter"]
        RETRY["Retry & Backoff Handler"]
        PAGE["Pagination Handler"]
    end

    subgraph BACKEND["2. Backend & Agent Orchestration"]
        API["Express REST API"]
        ORCH["Conversation Orchestrator"]

        subgraph AGENT["AI Agent Services"]
            CTX["Context Builder"]
            LANG["Language Detection"]
            INTENT["Intent Classification"]
            EXTRACT["Structured Outcome Extraction"]
            VALIDATE["Outcome Validation"]
            POLICY["Action Policy Engine"]
            RESP["Response Generation"]
        end

        ACTION["Operational Action Executor"]
    end

    subgraph CUSTOMER["3. Customer Communication"]
        CHAT["WhatsApp-Style Web Chat"]
        CUSTOMERUSER["Customer"]
        REMINDER["Reminder Worker"]
    end

    subgraph DATA["4. Persistence Layer"]
        DB[("PostgreSQL")]
        SHIPMENT["Shipment Repository"]
        CONVERSATION["Conversation Repository"]
        OUTCOME["Outcome & Action Repository"]
        TIMELINE["Timeline & Audit Repository"]
    end

    subgraph OPS["5. Operations Layer"]
        DASH["Operations Dashboard"]
        SHIPUI["Shipment Management"]
        CHATUI["Conversation Viewer"]
        TAKE["Human Takeover"]
        METRICS["Analytics & Metrics"]
    end

    TMS <--> CLIENT
    POLL --> ING
    ING --> PAGE
    PAGE --> CLIENT
    CLIENT --> LIMIT
    LIMIT --> RETRY

    TMS --> POLL
    ING --> API
    API --> ORCH

    ORCH --> CTX
    CTX --> LANG
    LANG --> INTENT
    INTENT --> EXTRACT
    EXTRACT --> VALIDATE
    VALIDATE --> POLICY
    POLICY --> ACTION
    ORCH --> RESP

    ORCH <--> CHAT
    CHAT <--> CUSTOMERUSER
    REMINDER --> CHAT

    ACTION --> CLIENT

    ING --> DB
    ORCH --> DB
    ACTION --> DB

    DB --> SHIPMENT
    DB --> CONVERSATION
    DB --> OUTCOME
    DB --> TIMELINE

    DB --> DASH
    DB --> SHIPUI
    DB --> CHATUI
    TAKE <--> ORCH
    DB --> METRICS

    style TMS fill:#2563eb,color:#ffffff
    style ORCH fill:#7c3aed,color:#ffffff
    style DB fill:#0f766e,color:#ffffff
    style ACTION fill:#0891b2,color:#ffffff
```

## 2.2 Component Responsibility

| Component | Responsibility |
|---|---|
| TMS | External source of truth for shipment status and operational actions |
| NDR Ingestion | Retrieves and processes new delivery failure events |
| TMS API Client | Handles authenticated communication with the external TMS |
| Rate Limiter | Ensures requests remain within the 30 requests/minute limit |
| Retry Handler | Handles transient API failures and network timeouts |
| Pagination Handler | Retrieves all available pages of NDR records |
| Express API | Exposes backend and evaluation endpoints |
| Conversation Orchestrator | Controls conversation lifecycle and workflow state |
| Context Builder | Prepares shipment and conversation context |
| Language Detector | Identifies customer language |
| Intent Classifier | Determines customer intent |
| Outcome Extractor | Extracts structured delivery preferences |
| Outcome Validator | Validates collected customer information |
| Action Policy Engine | Enforces permitted business operations |
| Action Executor | Executes approved TMS operations |
| PostgreSQL | Stores shipment, conversation, outcome, and event data |
| Reminder Worker | Sends eligible unanswered-customer reminders |
| Operations Dashboard | Provides shipment monitoring and operational analytics |
| Human Takeover | Allows an operator to manage an escalated conversation |

---

# 3. Technology Architecture

The application follows a modular monolithic architecture for straightforward development and deployment while maintaining clear service boundaries.

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React + Vite | Customer chat and operations dashboard |
| Backend | Node.js + Express | REST APIs and application orchestration |
| Database | PostgreSQL | Persistent application data |
| ORM | Prisma | Database access and schema management |
| AI Integration | LLM API | Natural-language understanding and response generation |
| Validation | Zod | Request and structured-output validation |
| API Integration | Native Fetch API | TMS communication |
| Rate Limiting | Bottleneck or equivalent | External API request control |
| Styling | Tailwind CSS | Responsive interfaces |
| Testing | Vitest + Supertest | Unit and integration testing |
| Deployment | Render or equivalent | Application hosting |
| Version Control | Git + GitHub | Source control and collaboration |

The LLM provider is abstracted behind an AI service interface so that the model can be changed without modifying the conversation orchestration logic.

Redis, Kafka, and separate microservices are not required for the initial implementation. Persistent jobs can be handled through PostgreSQL-backed workers.

---

# 4. Backend Architecture

## 4.1 Backend Modules

The backend is divided into independent functional modules.

### A. API Layer

Responsible for:

- Receiving frontend requests.
- Receiving evaluation requests.
- Validating request payloads.
- Invoking the appropriate application services.
- Returning standardized responses.
- Handling application errors.

### B. Integration Layer

Responsible for:

- Authenticating with the TMS.
- Retrieving shipment and NDR information.
- Handling pagination.
- Enforcing request limits.
- Retrying eligible operations.
- Verifying uncertain write operations.

### C. Agent Layer

Responsible for:

- Loading conversation context.
- Understanding customer messages.
- Detecting the language.
- Classifying customer intent.
- Extracting structured outcomes.
- Generating contextual responses.

### D. Action Layer

Responsible for:

- Checking business rules.
- Validating proposed actions.
- Preventing duplicate operations.
- Calling the relevant TMS operation.
- Verifying operation results.
- Recording the final operational outcome.

### E. Persistence Layer

Responsible for:

- Storing shipments.
- Maintaining conversation history.
- Persisting customer messages.
- Tracking operational actions.
- Maintaining shipment timelines.
- Supporting dashboard queries.

---

# 5. NDR Ingestion Architecture

## 5.1 Event Sources

NDR events enter DeliverLoop through either:

- TMS webhooks, where supported.
- Scheduled polling against the documented TMS listing endpoint.

The implementation can use the supported mechanism available in the sandbox.

## 5.2 Ingestion Workflow

```mermaid
flowchart TD

    A["TMS NDR Events"] --> B{"Event Source"}
    B --> C["Webhook Receiver"]
    B --> D["Scheduled Polling"]

    C --> E["NDR Ingestion Service"]
    D --> E

    E --> F["Validate Incoming Event"]
    F --> G{"Valid Event?"}

    G -->|No| H["Record Rejection"]
    G -->|Yes| I["Normalize NDR Data"]

    I --> J["Check Duplicate Event"]
    J --> K{"Already Processed?"}

    K -->|Yes| L["Skip Duplicate"]
    K -->|No| M["Persist Shipment"]

    M --> N["Persist NDR Event"]
    N --> O["Schedule Recovery Workflow"]
```

## 5.3 NDR Processing

Each incoming event is normalized into an internal application representation.

Illustrative internal structure:

```json
{
  "awb": "DL12345678",
  "orderId": "ORD12345",
  "ndrReason": "CUSTOMER_UNAVAILABLE",
  "shipmentStatus": "NDR",
  "paymentMode": "COD",
  "eventTimestamp": "2026-12-24T10:30:00Z"
}
```

The exact mapping must follow the actual TMS response schema.

The normalized representation prevents the rest of the application from depending directly on external TMS field names.

## 5.4 Deduplication

Duplicate NDR events must not create duplicate conversations or operational actions.

Deduplication is based on a stable source event identifier where available.

When the external system does not provide an event identifier, a deterministic fingerprint is generated from stable event attributes.

The database enforces uniqueness on the corresponding event identity.

Existing shipment records are updated rather than inserted repeatedly.

---

# 6. TMS Integration Architecture

## 6.1 TMS Client

All communication with the external TMS goes through a centralized TMS client.

Application services must not independently construct external TMS requests.

Responsibilities:

- API key authentication.
- HTTP request handling.
- Connection and request timeouts.
- Response parsing.
- Error normalization.
- Retry coordination.
- Request rate limiting.
- Operation verification.

The TMS endpoint paths and payload formats are configured according to the supplied sandbox documentation.

## 6.2 Rate Limiting

The mock TMS API permits a maximum of 30 requests per minute.

DeliverLoop uses a conservative shared request limiter.

Proposed initial configuration:

```javascript
{
  maxConcurrent: 1,
  minTime: 2100
}
```

This schedules approximately 28.6 requests per minute in a single backend process.

All requests, including retries, must pass through the same limiter.

For multiple application instances, the limiter must become shared or distributed. Independent in-memory limiters would not enforce a global request limit.

## 6.3 Retry Mechanism

Transient errors should be handled using bounded retries and exponential backoff with jitter.

Retryable conditions include:

- HTTP 408.
- HTTP 429.
- HTTP 500.
- HTTP 502.
- HTTP 503.
- HTTP 504.
- Appropriate network timeouts.

Permanent errors such as authentication failures and invalid requests should not be retried automatically.

Illustrative backoff schedule:

| Attempt | Base delay |
|---|---:|
| Initial request | 0 ms |
| Retry 1 | 500 ms |
| Retry 2 | 1,000 ms |
| Retry 3 | 2,000 ms |

Random jitter is added to avoid synchronized retry spikes.

If the API returns a valid `Retry-After` instruction, it takes precedence within the configured retry policy.

## 6.4 Pagination

Pagination is handled inside the integration layer.

The pagination adapter follows the actual mechanism documented by the TMS.

Supported patterns may include:

- Page and page size.
- Offset and limit.
- Cursor-based pagination.

The ingestion service must:

1. Fetch the first page.
2. Validate the response.
3. Persist the returned records.
4. Retrieve the next page.
5. Continue until no subsequent page remains.
6. Detect repeated cursors.
7. Record the ingestion result.

Large ingestion jobs should be processed in bounded batches instead of retaining the entire dataset in memory.

## 6.5 Idempotent Write-back

This is a critical reliability requirement.

The TMS sandbox may process a write successfully but lose the response before it reaches DeliverLoop.

A timeout does not necessarily mean that the operation failed.

Example:

```text
DeliverLoop sends reschedule request
               |
               v
TMS successfully schedules delivery
               |
               v
Response is lost
               |
               v
DeliverLoop receives timeout
               |
               v
Blind retry could create duplicate reschedule
```

### Solution

Use a stable idempotency key for each logical operational action.

Example:

```text
shipment_id + action_type + requested_outcome_id
```

The same logical action must reuse the same idempotency identity across retries.

### Write-back Workflow

```mermaid
flowchart TD

    A["Approved Operational Action"] --> B["Generate Stable Idempotency Key"]

    B --> C["Check Existing Action"]

    C --> D{"Already Completed?"}

    D -->|Yes| E["Return Stored Result"]
    D -->|No| F["Create Pending Action"]

    F --> G["Send TMS Request"]

    G --> H{"Response Received?"}

    H -->|Success| I["Verify and Persist Success"]

    H -->|Timeout / Uncertain Result| J["Reconcile TMS State"]

    J --> K{"Original Action Applied?"}

    K -->|Yes| I
    K -->|No| L["Retry Same Logical Action Safely"]

    L --> G

    I --> M["Record Timeline Event"]

    M --> N["Return Verified Outcome"]
```

If the TMS does not provide native idempotency support, DeliverLoop uses a persistent action ledger and checks the TMS's current state or operation history before retrying.

A local database lock alone is not sufficient to guarantee exactly-once execution across an external API boundary.

Actions with unresolved outcomes enter a reconciliation state and must not be reported to the customer as successful.

---

# 7. AI Agent Architecture

## 7.1 Agent Design Philosophy

DeliverLoop follows a deterministic orchestration architecture with LLM-assisted language understanding.

The LLM is responsible for:

- Understanding natural-language messages.
- Detecting customer intent.
- Extracting structured information.
- Generating appropriate localized responses.

The backend is responsible for:

- Maintaining conversation state.
- Enforcing business rules.
- Validating customer information.
- Determining permitted actions.
- Executing external operations.
- Recording outcomes.

The LLM does not receive unrestricted access to TMS APIs or database write operations.

## 7.2 AI Agent Pipeline

```mermaid
flowchart TD

    A["Incoming Customer Message"] --> B["Retrieve Conversation Context"]

    B --> C["PII Minimization and Masking"]

    C --> D["Language Detection"]

    D --> E["Intent Classification"]

    E --> F["Structured Information Extraction"]

    F --> G["Schema Validation"]

    G --> H{"Required Fields Complete?"}

    H -->|No| I["Generate Follow-up Question"]

    I --> J["Send Customer Response"]

    J --> A

    H -->|Yes| K["Business Rule Validation"]

    K --> L{"Action Permitted?"}

    L -->|No| M["Explain Limitation or Escalate"]

    L -->|Yes| N["Operational Action Executor"]

    N --> O["Verify TMS Outcome"]

    O --> P["Persist Outcome and Timeline"]

    P --> Q["Generate Localized Confirmation"]
```

## 7.3 Language Support

The system supports four customer communication modes:

| Language | Internal Language Identifier |
|---|---|
| English | ENGLISH |
| Hindi | HINDI |
| Hinglish | HINGLISH |
| Tamil | TAMIL |

Language detection occurs for every incoming message rather than being permanently fixed at conversation creation.

This allows customers to switch languages naturally.

The response generator maintains the language selected by the customer.

## 7.4 NDR Reason Classification

Each NDR reason maps to a predefined recovery workflow.

| NDR Reason | Conversation Workflow |
|---|---|
| CUSTOMER_UNAVAILABLE | Request preferred reattempt slot |
| WRONG_ADDRESS | Collect corrected address and pincode |
| NOT_ORDERED | Clarify customer intent and handle refusal or escalation |
| CUSTOMER_REFUSED | Confirm refusal and record appropriate outcome |
| UNREACHABLE | Initiate communication and schedule one reminder |

The actual NDR reason values are mapped from the TMS schema.

Unsupported or ambiguous failure reasons are escalated rather than handled using an arbitrary workflow.

## 7.5 Structured Outcome Extraction

Customer messages are converted into structured information.

Example:

Customer message:

"Kal shaam ko delivery kar dena."

Expected internal result:

```json
{
  "intent": "RESCHEDULE_DELIVERY",
  "language": "HINGLISH",
  "entities": {
    "date": "2026-12-25",
    "slot": "EVENING"
  },
  "missingFields": [],
  "requiresAction": true
}
```

The date must be resolved relative to the application's configured timezone and current date.

The extracted result is validated before execution.

Illustrative Zod schema:

```javascript
const OutcomeSchema = z.object({
  intent: z.enum([
    "RESCHEDULE_DELIVERY",
    "ADDRESS_UPDATE",
    "PREPAID_REQUEST",
    "CUSTOMER_REFUSAL",
    "NOT_ORDERED",
    "UNRELATED"
  ]),

  language: z.enum([
    "ENGLISH",
    "HINDI",
    "HINGLISH",
    "TAMIL"
  ]),

  entities: z.object({
    date: z.string().nullable(),
    slot: z.string().nullable(),
    pincode: z.string().nullable(),
    addressAvailable: z.boolean().default(false),
    landmarkAvailable: z.boolean().default(false)
  }),

  requiresAction: z.boolean()
});
```

This is a logical example; production schemas should also define the exact required fields and constraints for each action.

## 7.6 Conversation State Machine

The conversation lifecycle is managed by the backend.

```mermaid
stateDiagram-v2

    [*] --> INITIATED

    INITIATED --> ACTIVE

    ACTIVE --> WAITING_FOR_CUSTOMER

    WAITING_FOR_CUSTOMER --> ACTIVE

    ACTIVE --> AWAITING_VALIDATION

    AWAITING_VALIDATION --> ACTIVE
    AWAITING_VALIDATION --> ACTION_PENDING

    ACTION_PENDING --> ACTION_SUCCEEDED
    ACTION_PENDING --> ACTION_FAILED
    ACTION_PENDING --> RECONCILIATION_REQUIRED

    RECONCILIATION_REQUIRED --> ACTION_SUCCEEDED
    RECONCILIATION_REQUIRED --> ACTION_FAILED

    ACTION_SUCCEEDED --> RESOLVED
    ACTION_FAILED --> HUMAN_REVIEW

    ACTIVE --> ESCALATED
    WAITING_FOR_CUSTOMER --> REMINDER_SENT

    REMINDER_SENT --> ACTIVE
    REMINDER_SENT --> CLOSED

    ACTIVE --> OPTED_OUT
    ACTIVE --> CLOSED
    ACTIVE --> ESCALATED

    RESOLVED --> [*]
    CLOSED --> [*]
    OPTED_OUT --> [*]
```

The implementation should enforce valid transitions and prevent human-takeover or opt-out conversations from being processed by the automated agent.

A conversation can be considered operationally resolved only after its corresponding permitted outcome is successfully recorded and verified. An unresolved external write remains pending or escalated.

---

# 8. Operational Action Architecture

## 8.1 Action Executor

The Action Executor is the only component authorized to initiate shipment-changing TMS operations.

Supported action categories include:

| Action | Required Information |
|---|---|
| RESCHEDULE_DELIVERY | Valid delivery date and supported slot |
| UPDATE_ADDRESS | Corrected address and validated pincode |
| RECORD_REFUSAL | Confirmed customer refusal |
| SWITCH_TO_PREPAID | Customer request and supported payment operation |

The exact operations are limited to what the TMS API supports.

## 8.2 Action Execution Pipeline

```text
Customer Message
      |
      v
Intent Classification
      |
      v
Structured Outcome
      |
      v
Schema Validation
      |
      v
Business Rule Validation
      |
      v
Brand Permission Check
      |
      v
Idempotency Check
      |
      v
TMS API Operation
      |
      v
Result Verification
      |
      v
Database Persistence
      |
      v
Customer Confirmation
```

## 8.3 Confirmation Rules

DeliverLoop sends an operational success confirmation only when the TMS operation has been verified.

Examples:

- Reattempt scheduled: confirmed only after the reschedule operation succeeds.
- Address updated: confirmed only after the update is acknowledged and verified.
- Refusal recorded: confirmed only after the permitted refusal operation succeeds.

When an operation fails, the agent must communicate the limitation honestly or escalate to an operator.

No refunds, discounts, compensation, or unsupported promises are generated.

---

# 9. Database Architecture

## 9.1 Database Overview

PostgreSQL serves as the persistent application data store.

Prisma manages schema definitions, migrations, and application-level database access.

Primary entities:

- Brands
- Shipments
- NDR Events
- Conversations
- Messages
- Outcomes
- Operational Actions
- Timeline Events
- Opt-outs
- Brand Configurations
- Human Takeovers
- TMS Sync Runs

## 9.2 Entity Relationship Diagram

```mermaid
erDiagram

    BRANDS ||--o{ SHIPMENTS : owns

    SHIPMENTS ||--o{ NDR_EVENTS : generates

    SHIPMENTS ||--o{ CONVERSATIONS : has

    CONVERSATIONS ||--o{ MESSAGES : contains

    SHIPMENTS ||--o{ OUTCOMES : produces

    SHIPMENTS ||--o{ OPERATIONAL_ACTIONS : triggers

    SHIPMENTS ||--o{ TIMELINE_EVENTS : records

    BRANDS ||--o{ BRAND_CONFIGS : configures

    CONVERSATIONS ||--o{ HUMAN_TAKEOVERS : may_have

    BRANDS ||--o{ OPT_OUTS : maintains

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
        string order_id
        string shipment_status
        string ndr_reason
        string payment_mode
        timestamp created_at
        timestamp updated_at
    }

    NDR_EVENTS {
        uuid id PK
        uuid shipment_id FK
        string source_event_key
        string reason
        jsonb payload
        timestamp event_at
    }

    CONVERSATIONS {
        uuid id PK
        uuid shipment_id FK
        string status
        string language
        string control_mode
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

    OPERATIONAL_ACTIONS {
        uuid id PK
        uuid shipment_id FK
        string action_type
        string idempotency_key UK
        string status
        integer retry_count
        timestamp created_at
        timestamp completed_at
    }

    TIMELINE_EVENTS {
        uuid id PK
        uuid shipment_id FK
        string event_type
        jsonb metadata
        timestamp created_at
    }

    BRAND_CONFIGS {
        uuid id PK
        uuid brand_id FK
        jsonb configuration
        timestamp updated_at
    }

    OPT_OUTS {
        uuid id PK
        uuid brand_id FK
        string customer_identifier_hash
        timestamp created_at
    }

    HUMAN_TAKEOVERS {
        uuid id PK
        uuid conversation_id FK
        string operator_id
        string status
        timestamp created_at
    }
```

## 9.3 Entity Responsibilities

| Entity | Description |
|---|---|
| Brands | Tenant information and brand ownership |
| Shipments | Current local shipment representation |
| NDR Events | Individual incoming delivery failure records |
| Conversations | Customer interaction lifecycle |
| Messages | Customer and agent communication history |
| Outcomes | Structured customer resolution information |
| Operational Actions | External TMS write operations |
| Timeline Events | Immutable shipment-level event history |
| Brand Configs | Brand-specific tone, language, and action permissions |
| Opt-outs | Customer communication suppression preferences |
| Human Takeovers | Operator intervention records |

## 9.4 Data Integrity

The following constraints are essential:

- AWB must be unique within the appropriate tenant scope.
- Every shipment must reference an existing brand.
- NDR event identities must be unique.
- Each logical operational action must have a stable unique idempotency key.
- Messages must reference an existing conversation.
- Timeline events must reference an existing shipment.
- Tenant ownership must be checked for all relevant database operations.

Database transactions should be used for logically related local changes.

External network operations must not be placed inside long-running database transactions.

## 9.5 Data Retention

Customer conversations, messages, and shipment data should follow configured retention policies.

Personal information should be encrypted where appropriate, access-controlled, and deleted or anonymized according to the applicable retention policy.

---

# 10. Shipment Timeline Architecture

Each shipment maintains a chronological history of significant events.

Example:

```text
10:00:00  NDR_RECEIVED
10:00:05  SHIPMENT_INGESTED
10:00:10  CONVERSATION_STARTED
10:01:15  CUSTOMER_MESSAGE_RECEIVED
10:01:16  LANGUAGE_DETECTED
10:01:17  INTENT_CLASSIFIED
10:01:18  OUTCOME_EXTRACTED
10:01:20  OUTCOME_VALIDATED
10:01:22  TMS_WRITEBACK_STARTED
10:01:23  TMS_WRITEBACK_CONFIRMED
10:01:25  CUSTOMER_CONFIRMATION_SENT
10:01:26  CONVERSATION_RESOLVED
```

Each timeline event should contain:

```json
{
  "shipmentId": "shipment_internal_id",
  "eventType": "TMS_WRITEBACK_CONFIRMED",
  "timestamp": "2026-12-24T10:01:23Z",
  "metadata": {
    "actionType": "RESCHEDULE_DELIVERY",
    "actionId": "action_internal_id",
    "status": "SUCCEEDED"
  }
}
```

Timeline records should be append-only under normal application operation.

Sensitive customer data and API credentials must not be included in event metadata.

---

# 11. Customer Communication Architecture

## 11.1 Customer Channel

DeliverLoop initially provides a WhatsApp-style web chat interface.

The chat interface communicates with the backend through REST APIs.

The interface is not responsible for deciding operational outcomes.

All conversation state and action execution are controlled by the backend.

## 11.2 Communication Workflow

```mermaid
sequenceDiagram

    participant TMS
    participant API as DeliverLoop API
    participant DB as PostgreSQL
    participant Agent as AI Orchestrator
    participant Customer
    participant Ops as Operations Console

    TMS->>API: New NDR
    API->>DB: Persist shipment and event
    API->>Agent: Start recovery workflow

    Agent->>DB: Load shipment context
    Agent->>Customer: Localized opening message

    Customer->>API: Send message
    API->>Agent: Process message

    Agent->>Agent: Detect language and intent
    Agent->>Agent: Extract structured outcome
    Agent->>Agent: Validate required fields

    alt More information required
        Agent->>Customer: Ask follow-up question
    else Valid operational request
        Agent->>API: Request approved action
        API->>TMS: Execute write-back
        TMS-->>API: Operation result
        API->>DB: Persist outcome and timeline
        API-->>Agent: Verified result
        Agent->>Customer: Send confirmation
    end

    API->>Ops: Update operational state
```

## 11.3 Reminder System

The reminder mechanism uses persistent scheduling.

A conversation becomes eligible when:

- The customer has not responded.
- The reminder policy permits an additional message.
- The conversation is still active.
- The customer has not opted out.
- No reminder has previously been sent.

Relevant fields:

```text
reminder_due_at
reminder_sent_at
reminder_count
last_customer_message_at
```

The reminder worker must atomically claim eligible records to prevent duplicate reminders.

Only one automated reminder is allowed per eligible conversation.

## 11.4 Human Takeover

Human takeover is available when automated resolution is inappropriate.

Examples:

- Ambiguous customer intent.
- Repeated validation failures.
- Customer complaints.
- Unsupported operational requests.
- Repeated TMS failures.

When an operator takes over:

1. Conversation control changes to HUMAN.
2. Automated response generation is suspended.
3. The operator receives the conversation history.
4. Operator messages are recorded.
5. Operational actions remain subject to validation and permissions.

An explicitly opted-out conversation cannot be reopened for automated outreach.

---

# 12. Operations Console Architecture

The operations dashboard consumes backend REST APIs and PostgreSQL-backed aggregates.

## 12.1 Core Pages

| Route | Purpose |
|---|---|
| `/dashboard` | Operational overview |
| `/shipments` | Shipment search and filtering |
| `/shipments/:awb` | Shipment details and timeline |
| `/conversations` | Conversation management |
| `/conversations/:id` | Message history and takeover |
| `/analytics` | Recovery and performance metrics |
| `/settings` | Brand configuration and permitted actions |

## 12.2 Dashboard Metrics

| Metric | Calculation |
|---|---|
| Total NDRs | Unique eligible shipments with NDR events |
| Contact Rate | Successfully contacted shipments / eligible NDR shipments |
| Resolution Rate | Operationally resolved NDRs / contacted NDRs |
| Recovery Rate | NDRs with accepted recovery actions / eligible NDRs |
| Reattempt Success Rate | Delivered reattempts / completed reattempts |
| Confirmed Rescue Rate | Verified prevented RTOs / eligible shipments |
| Average Resolution Time | Average NDR-to-resolution duration |
| RTO Rate | Returned shipments / eligible shipment population |
| Cost per Rescue | Recovery costs / confirmed rescued shipments |

A reschedule acceptance is not considered a confirmed rescue.

Confirmed rescues require subsequent delivery evidence from the TMS.

## 12.3 Human Intervention

The console supports:

- Assigning conversations to operators.
- Taking over an active conversation.
- Reviewing customer intent.
- Inspecting extracted outcomes.
- Viewing failed operational actions.
- Monitoring TMS write-back results.
- Returning control to automation when permitted.

All operationally significant operator actions are recorded in the shipment timeline.

---

# 13. Required API Architecture

The Express backend exposes APIs for the frontend, operations console, and automated evaluation.

## 13.1 Evaluation Endpoints

The two evaluation endpoints below must preserve the exact routes, HTTP methods, request fields, and response structures required by the challenge.

### A. Start Conversation

```http
POST /api/eval/conversations
Content-Type: application/json
```

Request:

```json
{
  "awb": "DL12345678",
  "tms_api_key": "SANDBOX_API_KEY"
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

Processing sequence:

1. Validate the AWB and TMS key.
2. Authenticate with the supplied TMS tenant.
3. Retrieve the shipment's NDR information.
4. Identify the NDR reason.
5. Create or resume the appropriate conversation.
6. Persist conversation state.
7. Generate and return the opening message.

The supplied API key is kept server-side and securely associated with the conversation or tenant context. It is never returned to the frontend or included in an LLM prompt.

### B. Send Customer Message

```http
POST /api/eval/conversations/:id/messages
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

Processing sequence:

1. Validate conversation existence and state.
2. Store the incoming customer message.
3. Check opt-out and human takeover status.
4. Load conversation and shipment context.
5. Process customer intent.
6. Extract and validate structured information.
7. Execute required approved TMS action.
8. Verify the write-back result.
9. Persist the outcome and timeline events.
10. Generate the appropriate customer response.
11. Return the agent messages after processing and any required TMS write-back have completed.

The endpoint must not return an operational success confirmation while the corresponding TMS action remains unverified.

## 13.2 Internal API Groups

Proposed application API structure:

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Application health check |
| GET | `/api/shipments` | List shipments |
| GET | `/api/shipments/:awb` | Shipment details |
| GET | `/api/shipments/:awb/timeline` | Shipment event history |
| GET | `/api/conversations` | List conversations |
| GET | `/api/conversations/:id` | Conversation details |
| POST | `/api/conversations/:id/messages` | Send customer message |
| POST | `/api/conversations/:id/takeover` | Enable human takeover |
| POST | `/api/conversations/:id/release` | Release human takeover |
| GET | `/api/analytics/overview` | Dashboard KPIs |
| GET | `/api/analytics/recovery` | Recovery statistics |
| POST | `/api/eval/conversations` | Start evaluation conversation |
| POST | `/api/eval/conversations/:id/messages` | Submit evaluation customer message |

These are application API contracts, distinct from the external TMS endpoint paths.

---

# 14. Safety and Security Architecture

Customer data and operational integrity are treated as first-class system requirements.

## 14.1 PII Protection

Sensitive information may include:

- Customer names.
- Phone numbers.
- Full delivery addresses.
- Order identifiers where they identify an individual.
- Personal customer messages.

Security controls:

1. Mask known personal information before building LLM prompts.
2. Do not send customer phone numbers or full existing delivery addresses to the LLM.
3. Use a PII-aware extraction boundary for newly supplied address details.
4. Keep raw address values outside model prompts and application logs.
5. Protect stored customer information using appropriate encryption and access controls.
6. Redact personal information from application errors and monitoring systems.

The LLM should receive only the minimum context required to understand and classify the request.

Address information requiring operational use should be collected and handled by a protected application component, not exposed unnecessarily in model context.

## 14.2 STOP Opt-Out

When a customer sends `STOP`:

1. Detect the opt-out command.
2. Store the opt-out preference.
3. Suppress future automated customer outreach.
4. Stop pending reminders.
5. Record an opt-out timeline event.
6. Send an appropriate confirmation where permitted.

Opt-out enforcement must occur in the backend and must not depend on LLM interpretation alone.

## 14.3 Action Safety

The Action Policy Engine ensures:

- Only supported TMS actions can execute.
- Corrected addresses are validated before write-back.
- Rescheduling requests contain all required information.
- Customer refusal is not confused with an unrelated message.
- Model-generated output cannot override application policies.
- No refunds or discounts are promised without authorization.
- Failed or uncertain actions are not reported as successful.

## 14.4 Tenant Isolation

Brand-level data access is enforced through backend authorization and database queries.

A user associated with one brand cannot access shipment records, conversations, or operational data belonging to another brand.

Evaluation credentials must remain isolated from normal operator sessions.

## 14.5 Credential Security

- API keys are stored in environment variables or a secret manager.
- Sensitive credentials are never committed to Git.
- Credentials are not returned in API responses.
- TMS authentication details are excluded from LLM context.
- Logs redact tokens, authorization headers, and personal information.

---

# 15. Reliability and Failure Handling

DeliverLoop must continue operating safely when external services fail.

| Failure | Expected Handling |
|---|---|
| TMS HTTP 500 | Bounded retry with backoff |
| TMS HTTP 429 | Respect retry guidance and rate limits |
| TMS timeout during GET | Retry safely |
| TMS timeout during write | Reconcile before retrying |
| Invalid API credentials | Stop processing and report authentication failure |
| Invalid NDR record | Reject and record the validation error |
| Duplicate NDR event | Skip duplicate processing |
| LLM API unavailable | Retry within limits or escalate |
| Invalid model output | Reject and request a safe follow-up |
| Database failure | Stop dependent operations and surface an error |
| Customer abuse | Close or escalate appropriately |
| Customer STOP | Immediately suppress automated outreach |
| Reminder worker restart | Recover from persisted reminder state |
| Application restart | Restore conversations and pending actions from PostgreSQL |

## 15.1 Persistent Operations

Conversation state and pending actions are stored in PostgreSQL rather than process memory.

This allows the application to recover after:

- Application restarts.
- Deployment updates.
- Worker failures.
- Temporary external API outages.

## 15.2 Observability

Operational logs should include:

- Request correlation ID.
- Shipment internal ID.
- Conversation ID.
- TMS operation type.
- Retry count.
- Processing status.
- Error category.
- Processing duration.

Logs must never expose API credentials or unmasked customer PII.

Important operational monitoring indicators:

- TMS request failure rate.
- TMS rate-limit response count.
- Retry volume.
- Reconciliation backlog.
- Pending operational actions.
- AI processing failures.
- Average conversation response time.
- Unresolved conversation count.

---

# 16. Deployment Architecture

The initial deployment uses a modular monolithic application.

The React frontend can be built into static assets and served through the Express application, allowing the frontend and evaluation API to share one public origin.

PostgreSQL runs as a managed database.

A persistent worker or scheduled process handles ingestion and reminders.

## 16.1 Deployment Diagram

```mermaid
flowchart TB

    USER["Customer / Operations User"]

    subgraph HOST["Application Hosting"]
        WEB["DeliverLoop Application"]

        subgraph APP["Application Components"]
            FRONT["React Production Build"]
            EXPRESS["Express REST API"]
            AGENT["AI Agent Services"]
            ACTION["Action Executor"]
            WORKER["Background Workers"]
        end
    end

    DB[("Managed PostgreSQL")]

    TMS["Dellivery TMS Sandbox"]

    LLM["External LLM Provider"]

    USER --> FRONT
    USER --> EXPRESS

    FRONT --> EXPRESS
    EXPRESS --> AGENT
    AGENT --> ACTION
    ACTION --> TMS

    EXPRESS --> DB
    WORKER --> DB
    WORKER --> TMS

    AGENT --> LLM

    style WEB fill:#2563eb,color:#ffffff
    style DB fill:#0f766e,color:#ffffff
    style TMS fill:#7c3aed,color:#ffffff
```

## 16.2 Environment Configuration

The application uses environment-specific configuration.

Example `.env.example`:

```env
NODE_ENV=development
PORT=5000

DATABASE_URL=

TMS_BASE_URL=https://d1koyi9gmfyw6w.cloudfront.net
TMS_API_KEY=

LLM_API_KEY=
LLM_MODEL=

ENABLE_EVAL_ENDPOINTS=false

APP_SECRET=
LOG_LEVEL=info
```

Additional integration configuration, such as the authentication header format and retry limits, should be added according to the actual implementation.

Never place real credentials in `.env.example`.

## 16.3 Deployment Requirements

- Persistent PostgreSQL database.
- Environment-based configuration.
- Secure API credential storage.
- Publicly accessible application URL.
- Correct evaluation endpoint availability.
- Persistent background processing.
- Database migrations during deployment.
- Health endpoint.
- Error monitoring.
- Availability through the required evaluation period.

---

# 17. Testing Architecture

DeliverLoop uses multiple levels of testing.

## 17.1 Unit Testing

Individual services are tested independently.

Examples:

- NDR normalization.
- Intent validation.
- Outcome schema validation.
- Language classification mapping.
- Rate limiter.
- Retry handler.
- Idempotency key generation.
- PII masking.

## 17.2 Integration Testing

Integration tests verify the interaction between internal services.

Examples:

- TMS client and shipment service.
- Shipment service and PostgreSQL.
- Conversation orchestrator and AI service.
- Action executor and mocked TMS.
- Timeline event persistence.
- Reminder scheduling and opt-out enforcement.

## 17.3 End-to-End Testing

Complete customer workflows are tested from the evaluation API to the resulting TMS state.

Scenarios:

| Scenario | Expected Result |
|---|---|
| English rescheduling | Correct slot and write-back |
| Hindi rescheduling | Correct multilingual resolution |
| Hinglish rescheduling | Correct structured extraction |
| Tamil conversation | Appropriate Tamil response |
| Wrong address | Correct address validation |
| Invalid pincode | Rejected or escalated |
| Customer refusal | Correct refusal outcome |
| Not ordered | Appropriate verification or escalation |
| Abusive message | Polite closure |
| STOP | Opt-out enforced |
| No customer response | One reminder |
| Duplicate request | No duplicate operational action |
| Lost TMS write response | Reconciliation |
| TMS HTTP 500 | Bounded retry |

## 17.4 Dataset Evaluation

The provided 300 customer conversations are used as an evaluation dataset.

Metrics include:

- Intent classification accuracy.
- Language identification accuracy.
- Slot extraction accuracy.
- Address information extraction accuracy.
- Outcome classification accuracy.
- Invalid operational action rate.
- TMS write-back success rate.
- Duplicate action count.

Evaluation results should be recorded using actual test executions rather than assumed performance values.

---

# 18. Engineering Trade-offs

The following architectural choices are deliberate.

| Decision | Reason |
|---|---|
| Modular monolith instead of microservices | Reduces deployment and coordination complexity |
| PostgreSQL for persistence | Supports relational integrity and durable workflow state |
| Prisma ORM | Simplifies schema migrations and database access |
| Deterministic orchestration | Keeps business decisions predictable |
| LLM-assisted extraction | Supports natural-language customer communication |
| Centralized TMS client | Enforces common reliability and authentication policies |
| Persistent action ledger | Supports idempotency and reconciliation |
| Database-backed reminders | Survives application restarts |
| Event timeline | Provides operational transparency and auditability |
| Human takeover | Handles ambiguous and unsupported cases safely |
| Shared API origin | Simplifies customer application and evaluator integration |

### Why not unrestricted autonomous agents?

Unrestricted agent access to external logistics operations could produce duplicate or invalid shipment updates.

DeliverLoop separates conversational intelligence from operational authority.

This allows the LLM to interpret customer messages while deterministic application services retain control over what actions can actually be executed.

### Why not multiple microservices?

The initial workload and five-day implementation window do not justify the operational complexity of independently deployed services.

The modules have clear internal boundaries and can be separated into services later if scaling requirements demand it.

---

# 19. Performance and Scalability Considerations

The system is initially optimized for the challenge's 2,000 NDR events while preserving an extensible architecture.

Future scaling considerations include:

- Batch-based NDR ingestion.
- Database indexes on AWB, brand ID, status, and event timestamps.
- Cursor-based database pagination for dashboard queries.
- Persistent background workers.
- Distributed TMS rate limiting.
- Bounded concurrent LLM requests.
- Retry queues and dead-letter handling.
- Tenant-aware data isolation.
- Cached read-only dashboard aggregates where appropriate.

The TMS's external request limit remains a hard operational constraint regardless of application scaling.

---

# 20. Future Enhancements

Potential extensions include:

1. WhatsApp Business API integration.
2. Outbound AI voice calling for unanswered customers.
3. Pincode serviceability integration.
4. Native Hindi and Tamil script support.
5. Predictive RTO risk scoring.
6. Advanced delivery slot optimization.
7. Configurable brand-specific agent policies.
8. Multitenant operational analytics.
9. Automated recovery prioritization.
10. Advanced reconciliation and failure monitoring.

These features can extend the platform without changing the core architecture.

---

# 21. Summary

DeliverLoop is designed as a modular, event-driven logistics recovery platform that combines conversational AI with reliable operational integrations.

Its architecture is based on five principles:

**1. Operational correctness:** Every AI-proposed action passes deterministic validation before execution.

**2. Reliability:** TMS operations use rate limiting, retries, idempotency, and reconciliation.

**3. Customer experience:** Multilingual conversations adapt to customer intent and delivery failure reason.

**4. Transparency:** Every meaningful shipment and operational event is recorded in a persistent timeline.

**5. Safety:** Customer privacy, action permissions, opt-out handling, and human intervention are enforced at the application level.

The ultimate objective is to reduce preventable RTOs, improve delivery recovery, and reduce manual operational effort for Dellivery and its D2C brands.

---

<p align="center">

**DeliverLoop 🚚**

*Every Failed Delivery Deserves Another Chance.*

</p>