# ga4-analytics-export

No-code setup for getting Google Analytics 4 (GA4) web-traffic data into a Google Sheet that refreshes automatically, so it can be queried with Gemini. It uses the Google Analytics add-on for Google Sheets, so there are no scripts, no BigQuery, and nothing to host. This folder holds the report definitions and the setup steps.

## Requirements

- Viewer (or higher) access to the GA4 property. Find the numeric **Property ID** in GA4 under Admin → Property details.
- A Google account that can use Sheets add-ons.

## Setup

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
