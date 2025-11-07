// Script to fetch Bible version IDs from the API
// Run: node scripts/fetch-bible-version-ids.js
// Or with API key: BIBLE_API_KEY=your_key node scripts/fetch-bible-version-ids.js
// Or: node scripts/fetch-bible-version-ids.js your_api_key_here

const axios = require('axios');
require('dotenv').config();

// Allow API key to be passed as environment variable or command line arg
const SCRIPTURE_API_BASE = (process.env.BIBLE_API_BASE || 'https://rest.api.bible/v1').replace(/\/$/, '');
const API_KEY = process.env.BIBLE_API_KEY || process.argv[2] || '';

async function fetchBibleVersions() {
  try {
    console.log(`Fetching from: ${SCRIPTURE_API_BASE}/bibles`);
    console.log(`Using API Key: ${API_KEY ? API_KEY.substring(0, 10) + '...' : 'NOT SET'}\n`);

    // First, get all bibles
    const response = await axios.get(`${SCRIPTURE_API_BASE}/bibles`, {
      headers: {
        'api-key': API_KEY,
      },
    });

    // Also try searching for specific versions using query parameters
    const searchVersions = ['NLT', 'NKJV', 'BSB', 'LSV', 'EMT'];
    const searchResults = {};
    
    for (const abbrev of searchVersions) {
      try {
        const searchResponse = await axios.get(`${SCRIPTURE_API_BASE}/bibles`, {
          headers: {
            'api-key': API_KEY,
          },
          params: {
            abbreviation: abbrev,
          },
        });
        if (searchResponse.data?.data?.length > 0) {
          searchResults[abbrev] = searchResponse.data.data[0];
        }
      } catch (e) {
        // Ignore search errors
      }
    }

    const bibles = response.data?.data || [];
    
    console.log(`Found ${bibles.length} Bible versions:\n`);
    
    // Filter for English versions we care about
    const targetVersions = ['BSB', 'KJV', 'WEB', 'LSV', 'ASV', 'EMT', 'NLT', 'NKJV'];
    
    // Also search by name patterns for versions that might have different abbreviations
    const namePatterns = {
      'BSB': ['berean', 'standard'],
      'LSV': ['literal', 'standard'],
      'EMT': ['majority', 'text'],
      'NLT': ['new living', 'living translation'],
      'NKJV': ['new king james', 'king james'],
    };
    
    const versionMap = {};
    
    bibles.forEach(bible => {
      const abbrev = (bible.abbreviationLocal || bible.abbreviation || '').toUpperCase();
      const name = (bible.name || bible.description || '').toLowerCase();
      
      // Direct abbreviation match
      if (targetVersions.includes(abbrev)) {
        versionMap[abbrev] = {
          id: bible.id,
          name: bible.name || bible.description || '',
          abbreviation: abbrev,
        };
      }
      
      // Name pattern matching for versions not found by abbreviation
      for (const [target, patterns] of Object.entries(namePatterns)) {
        if (!versionMap[target] && patterns.every(p => name.includes(p))) {
          // Check if it's not already matched (e.g., NKJV shouldn't match KJV)
          if (target === 'NKJV' && name.includes('new king james')) {
            versionMap[target] = {
              id: bible.id,
              name: bible.name || bible.description || '',
              abbreviation: abbrev || target,
            };
          } else if (target !== 'NKJV') {
            versionMap[target] = {
              id: bible.id,
              name: bible.name || bible.description || '',
              abbreviation: abbrev || target,
            };
          }
        }
      }
    });

    // Add search results (these override any previous matches)
    Object.entries(searchResults).forEach(([abbrev, bible]) => {
      versionMap[abbrev.toUpperCase()] = {
        id: bible.id,
        name: bible.name || bible.description || '',
        abbreviation: (bible.abbreviationLocal || bible.abbreviation || abbrev).toUpperCase(),
      };
    });

    console.log('Version ID Map (for BIBLE_ID_MAP):');
    console.log('const BIBLE_ID_MAP: Record<string, string> = {');
    Object.entries(versionMap).forEach(([abbrev, info]) => {
      console.log(`  '${abbrev}': '${info.id}', // ${info.name}`);
    });
    console.log('};\n');

    console.log('All available English versions:');
    bibles
      .filter(b => (b.language?.name || '').toLowerCase().includes('english'))
      .forEach(b => {
        const abbrev = (b.abbreviationLocal || b.abbreviation || '').toUpperCase();
        console.log(`  ${abbrev.padEnd(6)} - ${(b.name || '').padEnd(40)} - ID: ${b.id}`);
      });

    // Check if we found all target versions
    console.log('\n\nTarget versions status:');
    targetVersions.forEach(abbrev => {
      if (versionMap[abbrev]) {
        console.log(`  ✓ ${abbrev} - Found (ID: ${versionMap[abbrev].id})`);
      } else {
        console.log(`  ✗ ${abbrev} - NOT FOUND`);
      }
    });

  } catch (error) {
    console.error('Error fetching Bible versions:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

fetchBibleVersions();

