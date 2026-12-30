#!/bin/sh
# Stamp asset URLs with a content hash so browsers never mix a cached page with new code.
cd "$(dirname "$0")/.."
V=$(cat css/site.css js/app.js | sha1sum | cut -c1-8)
sed -i -E "s#(css/site\.css|js/app\.js)(\?v=[0-9a-f]+)?\"#\1?v=$V\"#g" index.html item.html
echo "stamped $V"
