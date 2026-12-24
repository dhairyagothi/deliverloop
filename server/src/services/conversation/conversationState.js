export const CONVERSATION_STATES = {
  INITIATED: "INITIATED",
  ACTIVE: "ACTIVE",
  WAITING_FOR_CUSTOMER: "WAITING_FOR_CUSTOMER",
  COLLECTING_DETAILS: "COLLECTING_DETAILS",
  PENDING_ACTION: "PENDING_ACTION",
  RESOLVED: "RESOLVED",
  ESCALATED: "ESCALATED",
  HUMAN_TAKEOVER: "HUMAN_TAKEOVER",
  CLOSED: "CLOSED",
  OPTED_OUT: "OPTED_OUT",
};

const transitions = {
  INITIATED: ["ACTIVE", "WAITING_FOR_CUSTOMER", "COLLECTING_DETAILS", "ESCALATED", "CLOSED", "OPTED_OUT"],
  ACTIVE: [
    "ACTIVE",
    "WAITING_FOR_CUSTOMER",
    "COLLECTING_DETAILS",
    "PENDING_ACTION",
    "ESCALATED",
    "HUMAN_TAKEOVER",
    "CLOSED",
    "OPTED_OUT",
  ],
  WAITING_FOR_CUSTOMER: [
    "ACTIVE",
    "WAITING_FOR_CUSTOMER",
    "COLLECTING_DETAILS",
    "PENDING_ACTION",
    "CLOSED",
    "OPTED_OUT",
    "ESCALATED",
  ],
  COLLECTING_DETAILS: [
    "ACTIVE",
    "WAITING_FOR_CUSTOMER",
    "COLLECTING_DETAILS",
    "PENDING_ACTION",
    "ESCALATED",
    "CLOSED",
    "OPTED_OUT",
  ],
  PENDING_ACTION: ["RESOLVED", "ESCALATED", "ACTIVE", "CLOSED", "OPTED_OUT"],
  HUMAN_TAKEOVER: ["ACTIVE", "CLOSED"],
  ESCALATED: ["HUMAN_TAKEOVER", "CLOSED"],
  RESOLVED: [],
  CLOSED: [],
  OPTED_OUT: [],
};

export function canTransition(from, to) {
  return transitions[from]?.includes(to) ?? false;
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid conversation transition: ${from} -> ${to}`);
  }
}

export function isTerminalState(status) {
  return status === "RESOLVED" || status === "CLOSED" || status === "OPTED_OUT";
}
