import Bottleneck from "bottleneck";

// TMS limit is 30 requests/minute per key.
// Spacing requests ~2.1s apart with maxConcurrent=1 keeps us safely under the cap (~28 req/min).
const tmsLimiter = new Bottleneck({
  maxConcurrent: 1,
  minTime: 2100,
});

export function createRateLimiter({ maxConcurrent = 1, minTime = 2100 } = {}) {
  return new Bottleneck({ maxConcurrent, minTime });
}

export default tmsLimiter;
