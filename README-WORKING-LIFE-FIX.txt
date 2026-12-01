WORKING LIFE - CACHE, HOME DATA AND SCHEDULE LAYOUT FIX

Upload the extracted repository files to the existing GitHub Pages repository and replace matching files. Keep the existing assets/ folder and its contents.

This repair fixes service-worker cache isolation (old cache names were not consistently removed and old cached app.js/styles.css could continue to load), refreshes Home schedule/goal data from the same local stores, normalizes calendar date matching, and removes the redundant date column from the Schedule page Today filter to avoid date/time collisions. Calendar decoration is positioned after the event card so it cannot cover entries.

Do not clear browser storage or reset the app. This package does not delete local records.
