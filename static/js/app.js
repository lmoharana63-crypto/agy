// Global application state
let allNotes = []; // Stores all parsed individual release note updates
let selectedNote = null; // Stores the currently selected note for sharing
let activeCategory = 'all';
let searchQuery = '';

// DOM Elements
const notesContainer = document.getElementById('notes-container');
const skeletonLoader = document.getElementById('skeleton-loader');
const emptyState = document.getElementById('empty-state');
const refreshBtn = document.getElementById('refresh-btn');
const refreshSpinner = document.getElementById('refresh-spinner');
const searchInput = document.getElementById('search-input');
const categoryFilters = document.getElementById('category-filters');
const cacheStatusText = document.getElementById('cache-status-text');
const themeToggle = document.getElementById('theme-toggle');
const sunIcon = document.getElementById('sun-icon');
const moonIcon = document.getElementById('moon-icon');

// Share Composer Elements
const shareComposer = document.getElementById('share-composer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const closeComposer = document.getElementById('close-composer');
const previewCategory = document.getElementById('preview-category');
const previewDate = document.getElementById('preview-date');
const previewSourceText = document.getElementById('preview-source-text');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCount = document.getElementById('char-count');
const charCounter = document.getElementById('char-counter');
const btnAutoShorten = document.getElementById('btn-auto-shorten');
const btnCopyTweet = document.getElementById('copy-tweet-btn');
const btnTweet = document.getElementById('tweet-btn');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

/* ----------------------------------------------------
   INIT & THEME TOGGLE
---------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchNotes(false);
    
    // Event Listeners
    refreshBtn.addEventListener('click', () => fetchNotes(true));
    searchInput.addEventListener('input', handleSearch);
    categoryFilters.addEventListener('click', handleCategoryFilter);
    themeToggle.addEventListener('click', toggleTheme);
    
    // Composer events
    closeComposer.addEventListener('click', closeComposerDrawer);
    drawerBackdrop.addEventListener('click', closeComposerDrawer);
    tweetTextarea.addEventListener('input', updateCharCount);
    btnAutoShorten.addEventListener('click', autoShortenTweet);
    btnCopyTweet.addEventListener('click', copyTweetToClipboard);
    btnTweet.addEventListener('click', triggerTweet);
});

// Initialize theme from localStorage or system preferences
function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
        updateThemeIcons(savedTheme);
    } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const defaultTheme = prefersDark ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', defaultTheme);
        updateThemeIcons(defaultTheme);
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcons(newTheme);
}

function updateThemeIcons(theme) {
    if (theme === 'dark') {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    } else {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    }
}

/* ----------------------------------------------------
   API INTERACTION
---------------------------------------------------- */
async function fetchNotes(forceRefresh = false) {
    // Show loading state
    setLoadingState(true);
    
    try {
        const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.success) {
            // Process the notes (split HTML content by <h3> headers to get individual updates)
            processRawEntries(data.notes);
            
            // Update status bar
            const sourceText = data.source === 'cache' ? 'Cached' : 'Fetched Live';
            cacheStatusText.textContent = `${sourceText} (Last updated: ${data.last_fetched || 'Just now'})`;
            
            // Apply filtering and search, then render
            applyFilters();
        } else {
            showToast(`Error: ${data.error || 'Failed to fetch release notes'}`);
            cacheStatusText.textContent = 'Failed to load updates';
        }
    } catch (error) {
        console.error(error);
        showToast('Network error. Failed to connect to server.');
        cacheStatusText.textContent = 'Server unavailable';
    } finally {
        setLoadingState(false);
    }
}

function setLoadingState(isLoading) {
    if (isLoading) {
        refreshSpinner.classList.add('spinning');
        refreshBtn.disabled = true;
        notesContainer.classList.add('hidden');
        skeletonLoader.classList.remove('hidden');
        emptyState.classList.add('hidden');
    } else {
        refreshSpinner.classList.remove('spinning');
        refreshBtn.disabled = false;
        skeletonLoader.classList.add('hidden');
        notesContainer.classList.remove('hidden');
    }
}

/* ----------------------------------------------------
   DATA PARSING & RESTRUCTURING
---------------------------------------------------- */
function processRawEntries(rawNotes) {
    allNotes = [];
    
    rawNotes.forEach((entry, entryIndex) => {
        const parsedUpdates = splitHtmlContent(entry.content, entry.title, entry.link, entry.id, entryIndex);
        // Filter out deprecated updates from the app
        const filteredUpdates = parsedUpdates.filter(note => {
            const cat = note.category.toLowerCase();
            return !cat.includes('deprecat');
        });
        allNotes.push(...filteredUpdates);
    });
}

/**
 * Splits standard Google Cloud release notes entry content by <h3> headers.
 * This separates individual updates (e.g. Feature, Announcement, Fixed) within a single day.
 */
function splitHtmlContent(htmlContent, date, url, entryId, entryIndex) {
    if (!htmlContent) return [];
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;
    
    const updates = [];
    const childNodes = Array.from(tempDiv.childNodes);
    
    let currentType = 'General';
    let currentGroupNodes = [];
    let updateIndex = 0;
    
    childNodes.forEach((node) => {
        if (node.nodeName === 'H3') {
            // Push previous accumulated group
            if (currentGroupNodes.length > 0) {
                updates.push(createUpdateObject(currentType, currentGroupNodes, date, url, entryId, entryIndex, updateIndex++));
            }
            // Set new category type
            currentType = node.textContent.trim();
            currentGroupNodes = [];
        } else {
            currentGroupNodes.push(node);
        }
    });
    
    // Push the final group
    if (currentGroupNodes.length > 0 || updates.length === 0) {
        updates.push(createUpdateObject(currentType, currentGroupNodes, date, url, entryId, entryIndex, updateIndex));
    }
    
    return updates;
}

function createUpdateObject(type, nodes, date, url, entryId, entryIndex, subIndex) {
    // Generate inner HTML content for the nodes
    const html = nodes.map(node => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent;
        return node.outerHTML || '';
    }).join('').trim();
    
    // Extract plain text for search and composer previews
    const plainText = nodes.map(node => node.textContent || '').join(' ').replace(/\s+/g, ' ').trim();
    
    return {
        uid: `${entryId}_${subIndex}`,
        type: type,
        category: type.toLowerCase(),
        html: html || '<p>No description provided.</p>',
        text: plainText,
        date: date,
        url: url,
        entryIndex: entryIndex
    };
}

/* ----------------------------------------------------
   FILTERING & RENDER LOGIC
---------------------------------------------------- */
function handleCategoryFilter(e) {
    const chip = e.target.closest('.filter-chip');
    if (!chip) return;
    
    // Update active visual state
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    
    activeCategory = chip.dataset.category;
    applyFilters();
}

function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    applyFilters();
}

function applyFilters() {
    const filtered = allNotes.filter(note => {
        // Category Filter
        const matchesCategory = activeCategory === 'all' || note.category === activeCategory;
        
        // Search Query Filter (searches type, date, and text content)
        const matchesSearch = !searchQuery || 
            note.type.toLowerCase().includes(searchQuery) ||
            note.date.toLowerCase().includes(searchQuery) ||
            note.text.toLowerCase().includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });
    
    renderNotes(filtered);
}

function renderNotes(notes) {
    notesContainer.innerHTML = '';
    
    if (notes.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    notes.forEach(note => {
        const card = document.createElement('article');
        card.className = 'note-card';
        card.setAttribute('data-uid', note.uid);
        card.setAttribute('data-cat', mapCategorySlug(note.category));
        
        if (selectedNote && selectedNote.uid === note.uid) {
            card.classList.add('selected');
        }
        
        card.innerHTML = `
            <div class="card-select-badge">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </div>
            <div class="card-header">
                <span class="category-badge">${note.type}</span>
                <span class="card-date">${note.date}</span>
            </div>
            <div class="card-body">
                ${note.html}
            </div>
            <div class="card-footer">
                <div class="card-actions">
                    <a href="${note.url}" target="_blank" rel="noopener noreferrer" class="card-link" title="Open official release note">
                        <span>Docs Source</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                            <polyline points="15 3 21 3 21 9"></polyline>
                            <line x1="10" y1="14" x2="21" y2="3"></line>
                        </svg>
                    </a>
                    <button class="card-share-btn" title="Compose X tweet for this update" aria-label="Compose tweet">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                        </svg>
                    </button>
                </div>
            </div>
        `;
        
        // Add card selection event (excluding direct link clicks or sharing clicks)
        card.addEventListener('click', (e) => {
            if (e.target.closest('a') || e.target.closest('.card-share-btn')) {
                // If sharing icon clicked directly, select card and open composer
                if (e.target.closest('.card-share-btn')) {
                    selectCard(note);
                }
                return;
            }
            selectCard(note);
        });
        
        notesContainer.appendChild(card);
    });
}

function mapCategorySlug(category) {
    if (category.includes('feature')) return 'feature';
    if (category.includes('announcement')) return 'announcement';
    if (category.includes('deprecated')) return 'deprecated';
    if (category.includes('fix') || category.includes('resolved')) return 'fixed';
    if (category.includes('change')) return 'changed';
    return 'general';
}

/* ----------------------------------------------------
   SELECTION & SHARE COMPOSER DRAWER
---------------------------------------------------- */
function selectCard(note) {
    // If clicking already selected card, toggle open/close
    if (selectedNote && selectedNote.uid === note.uid) {
        closeComposerDrawer();
        return;
    }
    
    selectedNote = note;
    
    // Highlight active card, de-select others
    document.querySelectorAll('.note-card').forEach(card => {
        if (card.getAttribute('data-uid') === note.uid) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    // Update Composer details
    previewCategory.textContent = note.type;
    previewCategory.className = `category-badge border-only ${mapCategorySlug(note.category)}`;
    previewDate.textContent = note.date;
    previewSourceText.textContent = note.text;
    
    // Setup initial template text
    tweetTextarea.value = generateDefaultTweetText(note, false);
    updateCharCount();
    
    // Open Composer slide-out drawer
    shareComposer.classList.add('open');
}

function closeComposerDrawer() {
    selectedNote = null;
    shareComposer.classList.remove('open');
    document.querySelectorAll('.note-card').forEach(card => {
        card.classList.remove('selected');
    });
}

function generateDefaultTweetText(note, shorten = false) {
    const heading = `BigQuery ${note.type} (${note.date}): `;
    const link = ` ${note.url}`;
    const hashtags = ` #BigQuery #GoogleCloud`;
    
    let bodyText = note.text
        .replace(/\s+/g, ' ')
        .trim();
        
    if (shorten) {
        const overhead = heading.length + link.length + hashtags.length;
        const maxBodyLen = 280 - overhead;
        if (bodyText.length > maxBodyLen) {
            bodyText = bodyText.substring(0, maxBodyLen - 3) + '...';
        }
    }
    
    return `${heading}${bodyText}${link}${hashtags}`;
}

function updateCharCount() {
    const len = tweetTextarea.value.length;
    charCount.textContent = len;
    
    // Style adjustments based on remaining limits
    if (len > 280) {
        charCounter.className = 'char-counter danger';
    } else if (len > 260) {
        charCounter.className = 'char-counter warning';
    } else {
        charCounter.className = 'char-counter';
    }
}

function autoShortenTweet() {
    if (!selectedNote) return;
    tweetTextarea.value = generateDefaultTweetText(selectedNote, true);
    updateCharCount();
    showToast('Tweet text automatically shortened to fit limit.');
}

function copyTweetToClipboard() {
    if (!tweetTextarea.value) return;
    
    navigator.clipboard.writeText(tweetTextarea.value).then(() => {
        showToast('Tweet content copied to clipboard!');
    }).catch(err => {
        console.error('Copy failed: ', err);
        showToast('Failed to copy. Please select and copy manually.');
    });
}

function triggerTweet() {
    if (!tweetTextarea.value) return;
    
    // Check if limits are exceeded, warn user
    if (tweetTextarea.value.length > 280) {
        showToast('Warning: Tweet exceeds 280 characters!');
    }
    
    const text = encodeURIComponent(tweetTextarea.value);
    const xIntentUrl = `https://twitter.com/intent/tweet?text=${text}`;
    window.open(xIntentUrl, '_blank', 'noopener,noreferrer');
}

/* ----------------------------------------------------
   UI UTILITY - TOAST
---------------------------------------------------- */
let toastTimeout;
function showToast(message) {
    clearTimeout(toastTimeout);
    toastMessage.textContent = message;
    toast.classList.add('show');
    toast.classList.remove('hidden');
    
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 300);
    }, 3000);
}
