# Calendar export regression checks

A timed event can cross midnight in the visitor's time zone even when the organiser's dates are the same. The interface now shows the end date in the selected time zone. Date-only events keep their dates and exclusive calendar ends.

The download status reports eligible and excluded event counts. Events without published time zones remain visible and are excluded from calendar files. Download failures leave the selection available and give recovery guidance. Calendar files retain their stable UIDs, cancellation status, and sequence, and include LAST-MODIFIED using the same timestamp as the collector.

Run the existing Python tests and `node tests/test_interface.cjs`, then `node tests/test_calendar_export.cjs`. The browser test uses synthetic events, blocks external requests, and checks the journey at 1365 px and 390 px, including keyboard download and event-data failure.

Worked example: 1 June 2027, 00:30–02:00 in Berlin is 31 May, 23:30–1 June, 01:00 in London. Its calendar times are 31 May, 22:30–1 June, 00:00 UTC. A two-day date-only event starting 1 June ends exclusively on 3 June in the calendar and is displayed as 1–2 June.

For browser checks, install Playwright 1.65.2 in an isolated test directory, install Chromium, set NODE_PATH to that directory's node_modules, and run `node tests/test_browser.cjs`. The review workflow does this without deployment permissions. It stores synthetic screenshots and a JSON receipt as a workflow artifact.

Localhost uses the local data files so the complete static site can be tested independently. The public hosted edition continues to read the maintained repository data. The existing canonical URL, redirects, public submission queue, and source register are unchanged.
