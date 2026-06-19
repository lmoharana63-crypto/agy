# BigQuery Release Notes Viewer

A modern, high-performance web application that aggregates and displays Google BigQuery release notes from the official Atom XML feed. The app splits feed entries by day and categorizes individual updates (Features, Announcements, Fixes, etc.), allowing you to search, filter, and share specific updates directly to X (Twitter).

## Features
- **Live Feed Aggregation**: Fetches the official Google Cloud BigQuery Atom feed.
- **Intelligent Split Parser**: Breaks down combined daily updates into individual, category-coded cards.
- **Real-Time Interactive Composer**: Select any update card to open a slide-out drawer containing a pre-populated post for X (Twitter).
- **Auto-Shorten Algorithm**: Automatically clips the update content so that the entire text, title, source URL, and hashtags fit within X's 280-character limit.
- **Sleek Light/Dark Mode**: Tailored HSL theme variables with glassmorphism panels and floating background gradient glows.
- **Local Search & Filter**: Instant filtering by categories and keyword searches.
- **Performance Caching**: 5-minute memory cache to prevent rate-limiting Google's servers, with a force-refresh capability.

## Technology Stack
- **Backend**: Python Flask, Requests, standard `xml.etree.ElementTree`
- **Frontend**: Plain HTML5, Vanilla CSS3 (modern flex/grid and HSL variables), Vanilla JavaScript (ES6)
- **Icons**: Hand-crafted custom SVG vectors

## Getting Started

### Prerequisites
- Python 3.10 or higher installed.

### Setup and Running Local Server
1. **Create and Activate a Virtual Environment** (already done for this project):
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```

2. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Start the Flask Server**:
   ```bash
   python app.py
   ```

4. **Access the App**:
   Open your browser and navigate to:
   [http://127.0.0.1:5000/](http://127.0.0.1:5000/)

## Project Structure
- [app.py](file:///C:/Users/ASUS/agy-cli-projects/app.py) - Flask main server, feed fetching, parsing, and caching.
- [templates/index.html](file:///C:/Users/ASUS/agy-cli-projects/templates/index.html) - Structural markup and SVG assets.
- [static/css/styles.css](file:///C:/Users/ASUS/agy-cli-projects/static/css/styles.css) - Modern responsive design styles and theme variables.
- [static/js/app.js](file:///C:/Users/ASUS/agy-cli-projects/static/js/app.js) - Client-side state, feed parsing, filter logic, and tweet composer.
- [requirements.txt](file:///C:/Users/ASUS/agy-cli-projects/requirements.txt) - List of required Python packages.
