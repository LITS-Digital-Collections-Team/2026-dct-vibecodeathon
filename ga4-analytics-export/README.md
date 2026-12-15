# ga4-analytics-export

Setup for getting Google Analytics 4 (GA4) web-traffic data out of GA4 on a schedule, into Google Drive CSVs or a Google Sheet, so it can be queried with Gemini. Two routes: a small Apps Script (recommended) or the no-code Google Analytics add-on for Sheets. No BigQuery and nothing to host. This folder holds the script, the report definitions and the setup steps.

## Option 1 (recommended): Apps Script export to Google Drive

`apps-script/Code.gs` pulls the reports below straight from the GA4 Data API and writes them to a Drive folder as CSV on a daily schedule. For each report it saves a dated file (`top_pages_2026-12-15.csv`, for history) and a `top_pages_latest.csv` that is overwritten every run, a stable file for Gemini or NotebookLM to read. It can also refresh one Sheet tab per report. The Property ID and Drive folder ID live in Script properties, not in the code.

Looker Studio has no API for exporting data, so this reads from GA4 directly instead. It gives aggregated rows, not event-level data.

Setup:

1. Create a Drive folder for the exports. Copy its ID (the part of the URL after `/folders/`).
2. Go to script.google.com, create a new project, and paste in `apps-script/Code.gs`. In Project Settings, tick "Show appsscript.json manifest file in editor" and paste in `apps-script/appsscript.json` (this enables the Google Analytics Data API service and the permissions).
3. In Project Settings -> Script properties, add `PROPERTY_ID` (GA4 Admin -> Property details) and `DRIVE_FOLDER_ID`. Optionally add `WRITE_SHEET_TABS` = `true` if you created the script from a Sheet (Extensions -> Apps Script) and want tabs too.
4. Run `exportAll` once and approve the permissions. Check the folder for the CSVs, and check Executions if anything fails.
5. Run `createDailyTrigger` once to schedule `exportAll` daily at about 6am. `removeTriggers` undoes it.

To change what is pulled, edit `REPORTS`, `START_DATE` and `END_DATE` at the top of `Code.gs`. Field names must be valid GA4 API dimensions and metrics.

## Option 2: Sheets add-on (no code)

### Requirements

- Viewer (or higher) access to the GA4 property. Find the numeric **Property ID** in GA4 under Admin → Property details.
- A Google account that can use Sheets add-ons.

### Setup

1. Create a new Google Sheet (e.g. "GA4 Traffic Data").
2. Go to Extensions → Add-ons → Get add-ons, search for **Google Analytics**, and install it. Approve the permissions.
3. Go to Extensions → Google Analytics → Create new report. This adds a **Report Configuration** sheet.
4. For each report in the table below, fill one column of Report Configuration (type GA4, your Property ID, the report name, dimensions, metrics, date range, limit). Field labels in the add-on can vary slightly by version.
5. Go to Extensions → Google Analytics → Run reports. Each report is written to its own tab.
6. Go to Extensions → Google Analytics → Schedule reports. Enable it and choose a frequency (daily or weekly).

## Report definitions

Use start date `90daysAgo` and end date `yesterday` for all of them (the add-on accepts GA4 relative dates).

| Report name | Dimensions | Metrics | Limit |
|---|---|---|---|
| `daily_traffic` | `date` | `sessions`, `activeUsers`, `newUsers`, `screenPageViews`, `engagementRate` | 100 |
| `top_pages` | `pagePath`, `pageTitle` | `screenPageViews`, `activeUsers`, `averageSessionDuration` | 500 |
| `traffic_sources` | `sessionDefaultChannelGroup`, `sessionSourceMedium` | `sessions`, `activeUsers`, `engagementRate` | 250 |
| `countries` | `country` | `sessions`, `activeUsers` | 250 |
| `devices` | `deviceCategory` | `sessions`, `activeUsers`, `engagementRate` | 20 |

Keep the tab names equal to the report names above. Clear tab names help Gemini pick the right table.

## Using it with Gemini

- **Gemini in Google Sheets:** open the Sheet and use the Gemini side panel to ask questions about the tabs.
- **Gemini app / NotebookLM:** attach the Sheet from Drive, or export a tab as CSV and upload it.

Example questions:

- Which pages had the biggest drop in views over the last 30 days compared with the 30 days before?
- Which channels bring the most engaged visitors?
- What share of traffic comes from mobile?
- Which countries outside the US send the most sessions?

## Notes

- GA4 may show a day or two of incomplete data, which is why the end date is `yesterday`.
- Standard Data API row limits apply. Raise the limit on `top_pages` if you need a longer tail.
- This repo doesn't store your Property ID or any exported data. Both stay in your Sheet.
