# DeliverLoop — Discovery Note

## 1. Problem Statement
Dellivery serves 2,000 D2C brands. Approximately **18% of cash-on-delivery (COD) shipments** fail on the first delivery attempt, generating a Non-Delivery Report (NDR). Currently, a 40-person NDR desk in Gurugram calls customers from a spreadsheet and reaches only **~35% of customers**—often after the courier has already initiated a return. Each return-to-origin (RTO) costs the brand **INR 150–200** in two-way freight, driving brand churn.

## 2. Users & Stakeholders
- **End Customers:** Want quick, low-effort delivery recovery in their preferred language (English, Hindi, Hinglish, or Tamil) without spam.
- **NDR Desk Team (Gurugram, led by Fatima):** Needs a single queue of every conversation, clear outcomes, and the ability to take over escalated cases.
- **Head of Last-Mile Operations (Ritu Malhotra):** Needs rescue metrics, RTO impact, median resolution time, and cost per rescued shipment (target: under INR 10 per rescue).
- **TMS Engineering (Karan):** Needs strict rate-limit compliance (30 req/min/key), idempotent write-backs, and pincode validation before address updates.
- **Brand Partners (10 pilot brands including Wakefit, boAt, Plum, Mamaearth, Bewakoof, Snitch, etc.):** Sensitive to unauthorized promises (no refunds, discounts, or free delivery).

## 3. Current vs. Proposed Workflow
| Step | Current (Manual) | Proposed (DeliverLoop) |
|---|---|---|
| Detection | Spreadsheet export | Webhook (`ndr.created`) + paginated polling (`GET /v1/ndr`) |
| First Contact | Manual call (35% reach, slow) | Automated chat within 30 minutes in customer's language |
| Resolution | Free-form notes | Structured workflows for 5 NDR reasons + 4 safety flows |
| TMS Update | Manual entry (risk of double-booking) | Validated, idempotent write-back (`Idempotency-Key`) |
| Follow-up | Ad-hoc / missed | Exactly 1 reminder on no reply, then hand off to ops |
| Escalation | Unstructured | Full conversation transcript + human takeover |

## 4. Operational Constraints (from Client Brief & Kick-off Call)
1. **TMS Sandbox Reliability:** Slow, returns 5xx errors intermittently, rate-limited to **30 req/min/key** (`429 + Retry-After`). Webhooks drop events, so paginated polling (`50/page`) is mandatory.
2. **No Double-Booking:** Retried writes without `Idempotency-Key` double-book couriers (who get penalised). Every write must carry a stable `Idempotency-Key` and reconcile on ambiguous timeouts.
3. **Re-attempt Window:** Today to **3 days ahead (IST)**, **no Sundays**, slots strictly `morning | afternoon | evening`.
4. **Address & Pincode Validation:** Requires house/building (`line1`), landmark, and pincode. Must check `GET /v1/pincodes/{pincode}` before calling `POST /v1/shipments/{awb}/address`.
5. **COD to Prepaid:** Switch via `POST /v1/shipments/{awb}/payment-mode {"mode":"prepaid"}`. **Never offer discounts, refunds, or free delivery.**
6. **Refusal / "Not Ordered":** Confirm intent calmly; if the customer insists, mark RTO (`POST /v1/shipments/{awb}/rto`) without arguing.
7. **Abuse & Off-Topic:** Close politely on abuse with no write-back and offer ops contact; gently redirect off-topic messages.
8. **Legal & Compliance:** No customer phone numbers or street addresses sent to third-party AI logs. On `STOP`, call `POST /v1/shipments/{awb}/opt-out` and send no further automated messages.
9. **Reminder Cap:** Exactly **one reminder** if the customer does not reply, then escalate to ops.

## 5. Success Metrics (4-Week Pilot Targets)
- **RTO Rate on Pilot Brands:** Reduce from **31% → below 24%**
- **Re-attempt Success Rate:** **> 70%**
- **Median Time to Resolve:** **< 2 hours**
- **First Contact SLA:** Reach every NDR customer within **30 minutes**
- **Cost per Rescued Shipment:** **< INR 10** (tracked for finance review)
- **Reporting Hygiene:** Distinguish *accepted re-attempts* from *confirmed rescues* (delivered after retry).

## 6. Dataset Findings (`dellivery_pack_v1.1`)
- **NDR Events (2,000 rows, 100% COD, 10 brands):**
  - `CUSTOMER_NOT_REACHABLE`: 757 (37.9%)
  - `ADDRESS_ISSUE`: 462 (23.1%)
  - `FUTURE_DELIVERY_REQUESTED`: 270 (13.5%)
  - `CUSTOMER_REFUSED`: 266 (13.3%)
  - `COD_NOT_READY`: 245 (12.3%)
  - Preferred languages: `hi` (675), `null` (613), `en` (452), `ta` (260).
- **Sample Conversations (300 rows):**
  - Languages: `en` (94), `hinglish` (88), `hi` (69), `ta` (49).
  - Gold actions: `reattempt` (97), `address_update` (55, incl. invalid pincode rejections), `prepaid` (31), `rto` (26), `no_reply` (21), `close_politely` (20), `redirect` (18), `no_promise` (17), `opt_out` (15).

## 7. Key Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Double-booked re-attempts | Unique `Idempotency-Key` per action + reconcile-before-retry on timeouts |
| Invalid pincode write-backs | Mandatory 6-digit regex + `GET /v1/pincodes/{pincode}` pre-check |
| PII leaked to LLM or logs | Redact phone numbers/addresses before LLM calls and in structured logger |
| Unauthorized brand promises | Deterministic policy guard + system prompt restrictions |
| Dropped webhook events | Scheduled paginated polling (`GET /v1/ndr`) as primary sync |
| Customer spam / opt-out breach | Server-side opt-out table + atomic single-reminder enforcement |
| Ambiguous or angry customers | Polite closure, zero write-back, human takeover queue |

## 8. Out of Scope (v1 Pilot)
- Physical courier execution and live GPS tracking
- Guaranteed delivery outcomes or automated refunds/discounts
- Real WhatsApp Business API provisioning (web chat simulates the channel)
- Multi-region microservice infrastructure
