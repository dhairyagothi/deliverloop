import {
  getOverviewMetrics,
  getNdrBreakdown,
  getRecoveryTrends,
  getRecentActivity,
  getSystemHealth,
} from "../services/analytics/analyticsService.js";

export async function overview(_req, res, next) {
  try {
    res.json(await getOverviewMetrics());
  } catch (err) {
    next(err);
  }
}

export async function ndrBreakdown(_req, res, next) {
  try {
    res.json({ data: await getNdrBreakdown() });
  } catch (err) {
    next(err);
  }
}

export async function recoveryTrends(_req, res, next) {
  try {
    res.json({ data: await getRecoveryTrends() });
  } catch (err) {
    next(err);
  }
}

export async function recentActivity(req, res, next) {
  try {
    const limit = Number(req.query.limit) || 15;
    res.json({ data: await getRecentActivity(undefined, limit) });
  } catch (err) {
    next(err);
  }
}

export async function systemHealth(_req, res, next) {
  try {
    res.json(await getSystemHealth());
  } catch (err) {
    next(err);
  }
}
