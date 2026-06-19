import os
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# BigQuery Release Notes RSS/Atom Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for feed entries to avoid hitting Google servers on every page load
feed_cache = {
    "entries": None,
    "expiry": 0,
    "last_fetched": None
}
CACHE_DURATION_SECONDS = 300  # 5 minutes

def parse_xml_feed(xml_data):
    """
    Parses the Atom XML feed into a list of dictionaries.
    """
    root = ET.fromstring(xml_data)
    # Atom XML namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry in root.findall('atom:entry', ns):
        title_elem = entry.find('atom:title', ns)
        id_elem = entry.find('atom:id', ns)
        updated_elem = entry.find('atom:updated', ns)
        link_elem = entry.find('atom:link', ns)
        content_elem = entry.find('atom:content', ns)
        
        # Extract textual content
        title = title_elem.text.strip() if title_elem is not None and title_elem.text else ""
        entry_id = id_elem.text.strip() if id_elem is not None and id_elem.text else ""
        updated = updated_elem.text.strip() if updated_elem is not None and updated_elem.text else ""
        
        # Link extraction
        link = ""
        if link_elem is not None:
            link = link_elem.attrib.get('href', '')
            
        content = content_elem.text if content_elem is not None and content_elem.text else ""
        
        entries.append({
            "id": entry_id,
            "title": title,
            "updated": updated,
            "link": link,
            "content": content
        })
        
    return entries

def get_release_notes(force_refresh=False):
    """
    Retrieves the release notes from the cache or fetches them from the live URL.
    """
    now = time.time()
    if not force_refresh and feed_cache["entries"] is not None and now < feed_cache["expiry"]:
        return feed_cache["entries"], "cache"
        
    try:
        headers = {
            "User-Agent": "BigQueryReleaseNotesViewer/1.0 (Flask Web Application)"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        entries = parse_xml_feed(response.content)
        
        # Update cache
        feed_cache["entries"] = entries
        feed_cache["expiry"] = now + CACHE_DURATION_SECONDS
        feed_cache["last_fetched"] = time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(now))
        
        return entries, "network"
    except Exception as e:
        # Fallback to cache if fetching fails
        if feed_cache["entries"] is not None:
            return feed_cache["entries"], f"fallback_error: {str(e)}"
        raise e

@app.route('/')
def index():
    """Serves the main application frontend."""
    return render_template('index.html')

@app.route('/api/notes', methods=['GET'])
def api_notes():
    """
    API endpoint that returns parsed release notes.
    Supports a ?refresh=true query parameter to force reloading the feed.
    """
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        entries, source = get_release_notes(force_refresh=force_refresh)
        return jsonify({
            "success": True,
            "source": source,
            "last_fetched": feed_cache["last_fetched"],
            "count": len(entries),
            "notes": entries
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == '__main__':
    # Default local dev port
    app.run(host='127.0.0.1', port=5000, debug=True)
