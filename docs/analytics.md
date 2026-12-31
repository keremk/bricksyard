# Analytics

How bricksyard.app counts visits, what it sends to PostHog, and how the dashboard is published. The consent model and setup are the ones of layoutyard.com, readtheupside.com and previously.fyi.

| What | Where |
| --- | --- |
| The only code that talks to PostHog | [analytics.ts](../src/analytics/analytics.ts) |
| Banner and the links in the help dialogs | [banner.ts](../src/analytics/banner.ts), [banner.css](../src/analytics/banner.css) |
| What an address may say | [address.ts](../src/analytics/address.ts) |
| The kind of an edit | [edit.ts](../src/project/edit.ts) |
| Privacy notice, at [/?privacy](https://bricksyard.app/?privacy) | [privacy.ts](../src/analytics/privacy.ts) |
| Permission to reach PostHog | `connect-src` in [_headers](../public/_headers) |
| Dashboard | [analytics-dashboard.mjs](../tools/analytics-dashboard.mjs) |
| Browser check | [analytics-check.mjs](../tools/analytics-check.mjs) |

The PostHog project is in the EU and shared with other sites, because the free plan allows one. Its token is public and part of the page. This site's events carry `surface: 'bricksyard'`, and the dashboard also filters on `$host = bricksyard.app`. To move to a project of its own, change the token in `analytics.ts` and the project name in the dashboard script.

PostHog is part of the build and loads on demand. The portable editor and the interactive guides made from it have no analytics and no banner: [offline.mjs](../tools/offline.mjs) swaps in [analytics-offline.ts](../src/analytics/analytics-offline.ts), and stops the build if PostHog's address is still in the file. Automated browsers are left out too, so the other checks never see the banner.

## Consent

| Answer | What happens |
| --- | --- |
| None yet | The banner shows. Page views wait in the page until the visitor answers or leaves. Leaving sends them, with only the properties in `counted`. PostHog counts them under a code that it computes on its servers and changes daily ([`cookieless_mode: 'on_reject'` with `opt_out_capturing_by_default`](https://posthog.com/docs/privacy/data-collection#cookieless-tracking)). Nothing is stored in the browser for analytics. |
| Yes | PostHog stores an identifier in `localStorage`. It receives page views, page leaves and the events below. The waiting page views are sent then, once. |
| No | Nothing is sent. PostHog doesn't load on later visits. Only the choice is stored. |
| Yes, then No | PostHog deletes its identifier. Nothing is sent from then on. |

The choice is saved as `bricksyard.analytics`. **Analytics choice** in How it works, in Help and in the privacy notice opens the banner again. An answer closes the banner in every open tab.

PostHog's page advises against this pair of settings for sites that want to send nothing before an answer. This site counts those visits on purpose, and the banner and the privacy notice say so.

The setting **Enable cookieless tracking** of the PostHog project must stay on. Without it PostHog discards page views from visitors who haven't answered.

Opening a set loads a new page. A visitor who opens several pages before choosing Yes is therefore counted anonymously for the earlier ones and once more with the identifier.

## Page views

| Property | Values |
| --- | --- |
| `section` | `home`, `build` (the editor), `instructions`, `buy`, `live` (a set an AI app works on), `privacy` |
| `set` | `porto-lume`, `alderwick`, `arnavutkoy`, `bangkok-tuk-tuk`, or `own` for a set someone made or changed |

Instructions and Buy bricks open inside the editor, and each counts as a page view. The first change to a ready-made set makes a copy, so its `set` is `own` from the next page view on.

The ID, name, bricks and private link of someone's own set never leave the browser. `before_send` removes page titles and cleans every address of this site, including the ones PostHog adds itself.

## Events

Only after a Yes. Each one also carries the `section` and `set` of its page.

| Event | When | Properties |
| --- | --- | --- |
| `design_opened` | Design with AI or Modify with AI opens | `kind`: `new` or `change` |
| `connect_opened` | The steps to connect an AI app are shown | `app` |
| `design_sent` | A request is opened in an AI app | `app`, `kind` |
| `design_progress` | The app picks up the request, shows a layout, starts to build or finishes the set, seen on the live page | `step`: `connected`, `layout`, `building` or `finished`; `app`, `kind` |
| `set_created` | A set is started, imported or copied | `how`: `by_hand`, `file`, `design_file`, `copy` or `selection` |
| `set_edited` | A change by hand, once per kind and page | `what`: `added`, `removed`, `recolored`, `figure`, `moved`, `light`, `stages`, `views` or `details` |
| `steps_built` | Building steps are checked off, once per quarter and page | `share`: `0%` to `100%` |
| `prices_checked` | The stores have answered a price check | `country`; `failed`: `none` or the stores without an answer |
| `part_replaced` | A part is replaced while buying | |
| `order_downloaded` | An order list is downloaded, once per store and page | `store`: `lego` or `service` |
| `set_exported` | A set is saved as a file | `file`: `project`, `guide`, `booklet`, `picture`, `ldraw` or `checklist` |
| `link_opened` | An outside link is followed | `domain` |

Never send anything a visitor typed. Add a new event to `Events` in `analytics.ts`, to this table and to the privacy notice together, and update the date of the notice.

## Dashboard

```sh
pnpm analytics:dashboard --check
pnpm analytics:dashboard
```

The first command runs each query and changes nothing. The second one also creates or updates the **Bricks Yard** dashboard and prints its address. It finds charts by name and overwrites edits made in PostHog.

The numbers at the top count the people who opened Design with AI or Modify with AI, and those who sent a request. Each person counts once in the period.

Visits by country has a row for visits without a country. PostHog [removes the IP address](https://posthog.com/docs/privacy/data-collection) of visitors who haven't chosen Yes before it looks up the country.

The site hides the referrer between its own pages, so the table of referrers asks for the one a visit started with.

Both read `POSTHOG_PERSONAL_API_KEY` from `.publish.vars`, which Git ignores, or from the environment. Copy `.publish.vars.example` to start. The key is a [personal API key](https://posthog.com/docs/api) limited to the project, with Dashboard: Write, Insight: Write, Query: Read and Project: Read. The key of another site in the same project works, too.

## Checking it

```sh
pnpm build
pnpm check:analytics --shots
```

The check answers PostHog's requests itself, so nothing is recorded. It goes through every answer, reads what would be sent and looks at the banner at three window sizes. Pictures go to `.local/analytics/`.

`pnpm dev` and `pnpm preview` in a normal browser do send events, with `localhost` or `127.0.0.1` as `$host`. The dashboard leaves them out. New events can take a few minutes to appear in PostHog.
