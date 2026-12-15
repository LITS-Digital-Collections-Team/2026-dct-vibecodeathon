/**
 * GA4 -> Google Drive CSV exporter (Apps Script, GA4 Data API).
 *
 * Pulls each report in REPORTS from a GA4 property and writes it to a Drive
 * folder as CSV: a dated file (history) and a "<name>_latest.csv" file that is
 * overwritten each run (a stable file for Gemini / NotebookLM to read).
 * If the script is bound to a Google Sheet, it can also refresh one tab per report.
 *
 * Nothing identifying lives in this file. Set these in
 * Project Settings -> Script properties:
 *   PROPERTY_ID      numeric GA4 Property ID (Admin -> Property details)
 *   DRIVE_FOLDER_ID  ID of the destination Drive folder (the part of its URL after /folders/)
 *   WRITE_SHEET_TABS optional, "true" to also write tabs (script must be bound to a Sheet)
 */

var START_DATE = '90daysAgo';
var END_DATE = 'yesterday'; // GA4 can be incomplete for the last day or two

// limit = max rows to fetch for that report.
var REPORTS = [
  { name: 'daily_traffic', dimensions: ['date'],
    metrics: ['sessions', 'activeUsers', 'newUsers', 'screenPageViews', 'engagementRate'], limit: 100 },
  { name: 'top_pages', dimensions: ['pagePath', 'pageTitle'],
    metrics: ['screenPageViews', 'activeUsers', 'averageSessionDuration'], limit: 500 },
  { name: 'traffic_sources', dimensions: ['sessionDefaultChannelGroup', 'sessionSourceMedium'],
    metrics: ['sessions', 'activeUsers', 'engagementRate'], limit: 250 },
  { name: 'countries', dimensions: ['country'],
    metrics: ['sessions', 'activeUsers'], limit: 250 },
  { name: 'devices', dimensions: ['deviceCategory'],
    metrics: ['sessions', 'activeUsers', 'engagementRate'], limit: 20 }
];

var PAGE_SIZE = 10000; // rows per API request

/** Entry point: run this manually or from the trigger. */
function exportAll() {
  var props = PropertiesService.getScriptProperties();
  var propertyId = requireProp_(props, 'PROPERTY_ID');
  var folder = DriveApp.getFolderById(requireProp_(props, 'DRIVE_FOLDER_ID'));
  var writeTabs = props.getProperty('WRITE_SHEET_TABS') === 'true';
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

  var failures = [];
  REPORTS.forEach(function (report) {
    try {
      var table = fetchReport_(propertyId, report);
      var csv = toCsv_(table);
      saveFile_(folder, report.name + '_' + stamp + '.csv', csv);
      saveFile_(folder, report.name + '_latest.csv', csv);
      if (writeTabs) writeTab_(report.name, table);
      Logger.log('%s: %s rows', report.name, table.length - 1);
    } catch (e) {
      // One bad report shouldn't stop the others.
      failures.push(report.name + ': ' + e.message);
      Logger.log('FAILED %s: %s', report.name, e.message);
    }
  });
  if (failures.length) throw new Error('Some reports failed:\n' + failures.join('\n'));
}

/** Run once to schedule exportAll daily (~6am). Replaces any existing trigger for it. */
function createDailyTrigger() {
  removeTriggers();
  ScriptApp.newTrigger('exportAll').timeBased().everyDays(1).atHour(6).create();
}

function removeTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'exportAll') ScriptApp.deleteTrigger(t);
  });
}

// ---------- internals ----------

function requireProp_(props, key) {
  var v = props.getProperty(key);
  if (!v) throw new Error('Missing script property ' + key + ' (Project Settings -> Script properties).');
  return v;
}

/** Returns [headerRow, ...dataRows], paging through the API up to report.limit rows. */
function fetchReport_(propertyId, report) {
  var header = report.dimensions.concat(report.metrics);
  var rows = [header];
  var offset = 0;
  while (offset < report.limit) {
    var pageLimit = Math.min(PAGE_SIZE, report.limit - offset);
    var response = AnalyticsData.Properties.runReport({
      dateRanges: [{ startDate: START_DATE, endDate: END_DATE }],
      dimensions: report.dimensions.map(function (d) { return { name: d }; }),
      metrics: report.metrics.map(function (m) { return { name: m }; }),
      limit: pageLimit,
      offset: offset
    }, 'properties/' + propertyId);

    var got = response.rows || [];
    got.forEach(function (r) {
      rows.push(
        r.dimensionValues.map(function (v) { return v.value; })
          .concat(r.metricValues.map(function (v) { return v.value; }))
      );
    });
    var total = Number(response.rowCount || 0);
    offset += got.length;
    if (got.length < pageLimit || offset >= total) break;
  }
  return rows;
}

function csvCell_(value) {
  var s = String(value);
  // Neutralize spreadsheet formula injection from page titles etc.
  if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function toCsv_(table) {
  return table.map(function (row) { return row.map(csvCell_).join(','); }).join('\n') + '\n';
}

/** Creates the file, or overwrites the existing one of that name in the folder. */
function saveFile_(folder, name, content) {
  var existing = folder.getFilesByName(name);
  if (existing.hasNext()) {
    existing.next().setContent(content);
  } else {
    folder.createFile(name, content, MimeType.CSV);
  }
}

function writeTab_(name, table) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('WRITE_SHEET_TABS is on but the script is not bound to a Sheet.');
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.clearContents();
  sheet.getRange(1, 1, table.length, table[0].length).setValues(table);
}
