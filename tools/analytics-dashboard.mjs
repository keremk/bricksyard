// Creates or updates the "Bricks Yard" dashboard in PostHog (docs/analytics.md). Every chart is
// defined here, so running it again puts the dashboard back the way this file describes.
//
//   pnpm analytics:dashboard --check   runs each query only
//   pnpm analytics:dashboard           runs each query, then publishes
//
// Needs POSTHOG_PERSONAL_API_KEY in .publish.vars or the environment: a personal API key limited
// to the PostHog project, with Dashboard: Write, Insight: Write, Query: Read and Project: Read.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = "https://eu.posthog.com";
const PROJECT_NAME = "Renku Website";
const DASHBOARD_NAME = "Bricks Yard";
const DASHBOARD_DESCRIPTION =
  "bricksyard.app: visits, sets, AI designs and orders. Managed by tools/analytics-dashboard.mjs in the legoset repository; edits made here are overwritten.";
const NOTE_HEAD = "## bricksyard.app";
const NOTE = `${NOTE_HEAD}\n\nVisits count everyone except visitors who chose No in the analytics banner, and are counted as sessions, because visitors who have not answered are new each day. Unique visitors are counted per day for the same reason. Actions and funnels count only visitors who chose Yes. A set someone made or changed shows as "own". Local traffic is left out.`;

/* ── chart builders ── */

// Production only, and only this site's events in the shared project.
const SITE = [
  { key: "$host", value: ["bricksyard.app"], operator: "exact", type: "event" },
  { key: "surface", value: ["bricksyard"], operator: "exact", type: "event" },
];
const SITE_SQL = `properties.$host = 'bricksyard.app' AND properties.surface = 'bricksyard'`;
// PostHog puts the dates of the dashboard, or else the last 30 days, in place of {filters}.
const RECENT_SQL = `${SITE_SQL} AND {filters}`;

const is = (key, ...value) => ({ key, value, operator: "exact", type: "event" });
const series = (event, { math = "total", name = event, properties = [] } = {}) => ({
  kind: "EventsNode",
  event,
  name: event,
  custom_name: name,
  math,
  properties,
});

const trends = (list, { interval = "day", dateFrom = "-30d", display = "ActionsLineGraph", breakdown } = {}) => ({
  kind: "InsightVizNode",
  source: {
    kind: "TrendsQuery",
    series: list,
    interval,
    dateRange: { date_from: dateFrom },
    properties: SITE,
    ...(breakdown ? { breakdownFilter: breakdown } : {}),
    trendsFilter: { display, showLegend: true },
  },
});

// Each step is a visitor who also took the steps before it, within two weeks.
const funnel = (steps) => ({
  kind: "InsightVizNode",
  source: {
    kind: "FunnelsQuery",
    series: steps.map(([event, name, ...properties]) => series(event, { name, properties })),
    dateRange: { date_from: "-30d" },
    properties: SITE,
    funnelsFilter: { funnelVizType: "steps", funnelWindowInterval: 14, funnelWindowIntervalUnit: "day" },
  },
});

const table = (query) => ({
  kind: "DataVisualizationNode",
  source: { kind: "HogQLQuery", query, filters: { dateRange: { date_from: "-30d" } } },
  display: "ActionsTable",
});

const visits = (name = "Visits", properties = []) => series("$pageview", { math: "unique_session", name, properties });
// Each person counts once in the whole period, however often they tried.
const people = (event, kind) =>
  trends([series(event, { math: "dau", name: "People", properties: [is("kind", kind)] })], { display: "BoldNumber" });
const byEvent = (property) => ({ breakdown: property, breakdown_type: "event" });

/* ── the charts, in dashboard order (12 columns) ── */

const week = { interval: "week", dateFrom: "-90d", display: "ActionsBar" };
const CHARTS = [
  {
    name: "People who opened Design with AI",
    description: "Tried to build a new set with AI in the last 30 days. Visitors who chose Yes only.",
    width: 3,
    height: 3,
    query: people("design_opened", "new"),
  },
  {
    name: "People who sent a new set to AI",
    description: "Went on from Design with AI to an AI app in the last 30 days. Visitors who chose Yes only.",
    width: 3,
    height: 3,
    query: people("design_sent", "new"),
  },
  {
    name: "People who opened Modify with AI",
    description: "Tried to change a set with AI in the last 30 days. Visitors who chose Yes only.",
    width: 3,
    height: 3,
    query: people("design_opened", "change"),
  },
  {
    name: "People who sent a change to AI",
    description: "Went on from Modify with AI to an AI app in the last 30 days. Visitors who chose Yes only.",
    width: 3,
    height: 3,
    query: people("design_sent", "change"),
  },
  {
    name: "Bricks Yard visits by channel",
    description: "Visits to bricksyard.app per week, split by where visitors came from.",
    width: 8,
    query: trends([visits()], { ...week, breakdown: { breakdown: "$channel_type", breakdown_type: "session" } }),
  },
  {
    name: "Bricks Yard visits, last 30 days",
    description: "Sessions on bricksyard.app, against the 30 days before.",
    width: 4,
    query: (() => {
      const q = trends([visits()], { display: "BoldNumber" });
      q.source.compareFilter = { compare: true };
      return q;
    })(),
  },
  {
    name: "Bricks Yard unique visitors per day",
    description:
      "Different browsers that visited each day, last 30 days. A visitor who has not answered the banner gets a new code every day, so add up days with care. One who opens several pages before clicking Yes can be counted twice that day.",
    width: 6,
    query: trends([series("$pageview", { math: "dau", name: "Unique visitors" })]),
  },
  {
    name: "Bricks Yard visits by country",
    description:
      "Visits in the last 30 days by country, and how many of them opened Design or Modify with AI. PostHog finds no country for visitors who have not chosen Yes.",
    width: 6,
    query: table(`
      SELECT coalesce(nullIf(properties.$geoip_country_name, ''), 'Not known (did not choose Yes)') AS country,
        uniqIf($session_id, event = '$pageview') AS visits,
        uniqIf($session_id, event = 'design_opened') AS opened_ai
      FROM events
      WHERE event IN ('$pageview', 'design_opened') AND ${RECENT_SQL}
      GROUP BY country
      ORDER BY visits DESC
      LIMIT 250`),
  },
  {
    name: "Bricks Yard visits by page",
    description:
      "Visits in the last 30 days that opened each kind of page: home, build (the editor), instructions, buy, live (a set an AI app works on), privacy.",
    width: 6,
    query: trends([visits()], { display: "ActionsBarValue", breakdown: byEvent("section") }),
  },
  {
    name: "Bricks Yard visits by set",
    description: "Visits per week that opened a set. \"own\" is a set someone made or changed.",
    width: 6,
    query: trends([visits("Visits", [{ key: "set", value: "is_set", operator: "is_set", type: "event" }])], {
      ...week,
      breakdown: byEvent("set"),
    }),
  },
  {
    name: "What visitors do with each set",
    description:
      "What visits did with each set in the last 30 days. The first change to a ready-made set makes a copy, which shows as \"own\" from the next page on. From \"edited it\" on, visitors who chose Yes only.",
    width: 12,
    height: 6,
    query: table(`
      SELECT properties.set AS brick_set,
        uniqIf($session_id, event = '$pageview') AS visits,
        uniqIf($session_id, event = '$pageview' AND properties.section = 'instructions') AS opened_instructions,
        uniqIf($session_id, event = '$pageview' AND properties.section = 'buy') AS opened_buy,
        uniqIf($session_id, event = 'set_edited') AS edited_it,
        uniqIf($session_id, event = 'design_sent') AS sent_to_ai,
        uniqIf($session_id, event = 'steps_built') AS checked_off_steps,
        uniqIf($session_id, event = 'steps_built' AND properties.share = '100%') AS finished_building,
        uniqIf($session_id, event = 'order_downloaded') AS downloaded_order,
        uniqIf($session_id, event = 'set_exported') AS exported_it
      FROM events
      WHERE event IN ('$pageview', 'set_edited', 'design_sent', 'steps_built', 'order_downloaded', 'set_exported')
        AND ${RECENT_SQL} AND properties.set IS NOT NULL
      GROUP BY brick_set
      ORDER BY visits DESC
      LIMIT 50`),
  },
  {
    name: "From idea to finished set",
    description: "Visitors in the last 30 days who opened Design with AI, sent the request, had an app pick it up and saw the set finished.",
    width: 6,
    query: funnel([
      ["design_opened", "Design with AI opened"],
      ["design_sent", "Request sent to an AI app"],
      ["design_progress", "App connected", is("step", "connected")],
      ["design_progress", "Set finished", is("step", "finished")],
    ]),
  },
  {
    name: "From Buy bricks to an order list",
    description: "Visitors in the last 30 days who opened Buy bricks, checked prices, downloaded an order list and went on to a store.",
    width: 6,
    query: funnel([
      // Only visitors who chose Yes can take the next steps, so leave out the anonymous page views.
      ["$pageview", "Buy bricks opened", is("section", "buy"), { key: "$cookieless_mode", value: "is_not_set", operator: "is_not_set", type: "event" }],
      ["prices_checked", "Prices checked"],
      ["order_downloaded", "Order list downloaded"],
      ["link_opened", "Store opened", is("domain", "lego.com", "welovewhatyoubuild.com")],
    ]),
  },
  {
    name: "Design with AI by app",
    description: "Visits in the last 30 days that connected an AI app, sent it a request or saw its set finished. Visitors who chose Yes only.",
    width: 6,
    query: table(`
      SELECT properties.app AS app,
        uniqIf($session_id, event = 'connect_opened') AS opened_connect,
        uniqIf($session_id, event = 'design_sent') AS sent_a_request,
        uniqIf($session_id, event = 'design_progress' AND properties.step = 'connected') AS app_connected,
        uniqIf($session_id, event = 'design_progress' AND properties.step = 'layout') AS got_a_layout,
        uniqIf($session_id, event = 'design_progress' AND properties.step = 'finished') AS got_a_set
      FROM events
      WHERE event IN ('connect_opened', 'design_sent', 'design_progress') AND ${RECENT_SQL}
      GROUP BY app
      ORDER BY sent_a_request DESC
      LIMIT 10`),
  },
  {
    name: "Price checks by country",
    description: "Visits in the last 30 days that checked prices, by the country to ship to, and how often a store did not answer. Visitors who chose Yes only.",
    width: 6,
    query: table(`
      SELECT upper(properties.country) AS country,
        uniq($session_id) AS visits,
        count() AS checks,
        countIf(properties.failed LIKE '%lego%') AS lego_failed,
        countIf(properties.failed LIKE '%service%') AS brick_service_failed
      FROM events
      WHERE event = 'prices_checked' AND ${RECENT_SQL}
      GROUP BY country
      ORDER BY visits DESC
      LIMIT 40`),
  },
  {
    name: "Where Bricks Yard visitors come from",
    description: "Visits in the last 30 days by the website they started from. $direct means no referrer.",
    width: 6,
    height: 6,
    // The site hides the referrer between its own pages, so ask for the one the visit started with.
    query: table(`
      SELECT coalesce(nullIf(session.$entry_referring_domain, ''), '$direct') AS referrer, uniq($session_id) AS visits
      FROM events
      WHERE event = '$pageview' AND ${RECENT_SQL}
      GROUP BY referrer
      ORDER BY visits DESC
      LIMIT 25`),
  },
  {
    name: "What people change by hand",
    description: "Visits in the last 30 days with each kind of edit in the editor or while buying. Visitors who chose Yes only.",
    width: 6,
    height: 6,
    query: trends([series("set_edited", { math: "unique_session", name: "Visits" })], { display: "ActionsBarValue", breakdown: byEvent("what") }),
  },
  {
    name: "Bricks Yard actions per week",
    description: "Visits per week with each action. Visitors who chose Yes only.",
    width: 12,
    query: trends(
      [
        ["design_opened", "Design with AI opened"],
        ["design_sent", "Request sent to an AI app"],
        ["set_created", "Set started, copied or imported"],
        ["set_edited", "Set edited"],
        ["steps_built", "Building steps checked off"],
        ["prices_checked", "Prices checked"],
        ["part_replaced", "Part replaced"],
        ["order_downloaded", "Order list downloaded"],
        ["set_exported", "Set exported"],
        ["link_opened", "Outside link opened"],
      ].map(([event, name]) => series(event, { math: "unique_session", name })),
      week,
    ),
  },
];

/* ── publishing ── */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function apiKey() {
  const path = join(root, ".publish.vars");
  const line =
    existsSync(path) && readFileSync(path, "utf8").split("\n").find((l) => /^\s*POSTHOG_PERSONAL_API_KEY\s*=/.test(l));
  const key = line
    ? line.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "")
    : process.env.POSTHOG_PERSONAL_API_KEY;
  if (!key) throw new Error("POSTHOG_PERSONAL_API_KEY is not set in .publish.vars (see docs/analytics.md).");
  return key;
}

function client(key) {
  return async function request(method, path, body) {
    const res = await fetch(new URL(path, APP), {
      method,
      redirect: "error",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(30000),
    });
    const text = await res.text();
    if (!res.ok) {
      const hint =
        res.status === 401 || res.status === 403
          ? " Give the key Dashboard: Write, Insight: Write, Query: Read and Project: Read."
          : "";
      throw new Error(`PostHog ${method} ${path} answered HTTP ${res.status}: ${text.replaceAll(key, "[key]").slice(0, 300)}${hint}`);
    }
    return text ? JSON.parse(text) : null;
  };
}

/** Lays the charts out left to right in rows of 12 columns, under the note. */
function layouts() {
  let x = 0;
  let y = 2;
  let row = 0;
  return CHARTS.map((chart) => {
    const h = chart.height ?? 5;
    if (x + chart.width > 12) {
      y += row;
      x = 0;
      row = 0;
    }
    const layout = { x, y, w: chart.width, h };
    x += chart.width;
    row = Math.max(row, h);
    return layout;
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== "--check")) throw new Error("Usage: pnpm analytics:dashboard [--check]");
  const api = client(apiKey());
  const project = await api("GET", "/api/projects/@current/");
  if (project.name !== PROJECT_NAME) throw new Error(`The key's project is "${project.name}", not "${PROJECT_NAME}".`);
  const base = `/api/projects/${project.id}`;

  // Every query first, so a broken chart stops the run before the dashboard changes.
  const failures = [];
  for (const chart of CHARTS) {
    try {
      const result = await api("POST", `${base}/query/`, { query: chart.query.source });
      console.log(`Checked "${chart.name}": ${result.results?.length ?? 0} rows.`);
    } catch (e) {
      failures.push(`"${chart.name}": ${e.message}`);
    }
  }
  if (failures.length) throw new Error(`${failures.length} chart queries failed:\n${failures.join("\n")}`);
  if (args.includes("--check")) return;

  const all = await api("GET", `${base}/dashboards/?limit=200`);
  const found = all.results.find((d) => d.name === DASHBOARD_NAME && !d.deleted);
  const dashboard = found
    ? await api("PATCH", `${base}/dashboards/${found.id}/`, { description: DASHBOARD_DESCRIPTION })
    : await api("POST", `${base}/dashboards/`, { name: DASHBOARD_NAME, description: DASHBOARD_DESCRIPTION });
  const path = `${base}/dashboards/${dashboard.id}/`;
  const tiles = () => api("GET", path).then((d) => d.tiles.filter((t) => !t.deleted));

  let current = await tiles();
  for (const chart of CHARTS) {
    const insight = { name: chart.name, description: chart.description, query: chart.query };
    const tile = current.find((t) => t.insight?.name === chart.name);
    if (tile) await api("PATCH", `${base}/insights/${tile.insight.id}/`, insight);
    else await api("POST", `${base}/insights/`, { ...insight, dashboards: [dashboard.id] });
  }
  const note = current.find((t) => t.text?.body?.startsWith(NOTE_HEAD));
  await api("PATCH", path, {
    tiles: [note ? { id: note.id, text: { id: note.text.id, body: NOTE } } : { text: { body: NOTE } }],
  });

  current = await tiles();
  const planned = layouts();
  const positions = current.map((t, i) => {
    const at = CHARTS.findIndex((c) => c.name === t.insight?.name);
    const layout = t.text?.body?.startsWith(NOTE_HEAD)
      ? { x: 0, y: 0, w: 12, h: 2 }
      : at >= 0
        ? planned[at]
        : { x: 0, y: 100 + i * 5, w: 6, h: 5 };
    return { id: t.id, layouts: { sm: layout, xs: { x: 0, y: layout.y, w: 1, h: layout.h } } };
  });
  await api("PATCH", path, { tiles: positions });
  console.log(`Published "${DASHBOARD_NAME}" with ${CHARTS.length} charts: ${APP}/project/${project.id}/dashboard/${dashboard.id}`);
}

main().catch((e) => {
  console.error(`[analytics-dashboard] ${e.message}`);
  process.exitCode = 1;
});
