export type BookMetadata = {
  author?: string;
  audience?: string;
  purpose?: string;
  periodLabel?: string; // e.g., 'late Bronze Age', 'Second Temple period', 'early Roman imperial period'
  placementNote?: string; // brief structural note
  approvedCrossRefs?: string[]; // safe, curated cross references for background use
};

// Minimal, conservative metadata for better grounding. Expand over time.
// Names should match the book name at the start of verse refs (e.g., 'Deuteronomy 2:3').
export const BIBLE_METADATA: Record<string, BookMetadata> = {
  Genesis: {
    author: 'traditionally Moses',
    audience: 'Israel',
    purpose: 'Origins of creation, humanity, and God’s covenant beginnings',
    periodLabel: 'patriarchal era (broadly)',
    placementNote: 'Torah/Pentateuch',
    approvedCrossRefs: ['John 1:1-3', 'Hebrews 11:8-12', 'Psalm 19:1-2'],
  },
  Exodus: {
    author: 'traditionally Moses',
    audience: 'Israel',
    purpose: 'God’s deliverance and covenant formation at Sinai',
    periodLabel: 'late Bronze Age (commonly associated)',
    placementNote: 'Torah/Pentateuch',
    approvedCrossRefs: ['Exodus 20:1-3', 'Deuteronomy 5:6-10', '1 Corinthians 10:1-4'],
  },
  Deuteronomy: {
    author: 'traditionally Moses (with later editorial closure)',
    audience: 'Israel on the plains east of the Jordan',
    purpose: 'Covenant renewal and exhortation before entry into the land',
    periodLabel: 'late Bronze Age (commonly associated)',
    placementNote: 'Closing book of the Torah/Pentateuch',
    approvedCrossRefs: ['Deuteronomy 6:4-5', 'Joshua 1:7-9', 'Matthew 22:37-40'],
  },
  Psalms: {
    author: 'multiple authors (traditionally David and others)',
    audience: 'Israel (worship/prayer)',
    purpose: 'Prayer and worship across seasons of faith',
    periodLabel: 'varied (largely First/Second Temple periods)',
    placementNote: 'Poetry/Writings',
    approvedCrossRefs: ['Psalm 23:1-3', 'Psalm 1:1-3', 'Hebrews 13:15'],
  },
  Isaiah: {
    author: 'traditionally Isaiah son of Amoz',
    audience: 'Judah and Jerusalem',
    purpose: 'Prophetic warning and comfort; judgment and restoration',
    periodLabel: 'Assyrian period (8th–7th century BC, broadly)',
    placementNote: 'Major Prophets',
    approvedCrossRefs: ['Isaiah 40:1-5', 'Matthew 1:22-23', 'Luke 4:17-21'],
  },
  Matthew: {
    author: 'traditionally Matthew the apostle',
    audience: 'early Christian communities (Jewish and Gentile)',
    purpose: 'Proclaim Jesus as Messiah and teacher of the kingdom',
    periodLabel: 'early Roman imperial period',
    placementNote: 'Gospel',
    approvedCrossRefs: ['Matthew 5:17-20', 'Isaiah 7:14', 'Deuteronomy 6:5'],
  },
  Luke: {
    author: 'traditionally Luke the physician',
    audience: 'Theophilus and broader Christian audience',
    purpose: 'Orderly account of Jesus’s life and ministry',
    periodLabel: 'early Roman imperial period',
    placementNote: 'Gospel',
    approvedCrossRefs: ['Luke 4:18-19', 'Isaiah 61:1-2', 'Acts 1:1-3'],
  },
  John: {
    author: 'traditionally John the apostle',
    audience: 'early Christian communities',
    purpose: 'That readers may believe Jesus is the Christ, the Son of God',
    periodLabel: 'early Roman imperial period',
    placementNote: 'Gospel',
    approvedCrossRefs: ['John 1:1-5', 'John 20:31', 'Genesis 1:1-3'],
  },
  Romans: {
    author: 'Paul the apostle',
    audience: 'believers in Rome',
    purpose: 'Teach the gospel and its implications for Jews and Gentiles',
    periodLabel: 'early Roman imperial period',
    placementNote: 'Pauline Epistles',
    approvedCrossRefs: ['Romans 1:16-17', 'Habakkuk 2:4', 'Romans 8:28-30'],
  },
};

export function getBookMetadata(rawBookName: string): BookMetadata | undefined {
  const name = rawBookName.trim();
  // Direct match
  if (BIBLE_METADATA[name]) return BIBLE_METADATA[name];
  // Handle numbered books with possible whitespace (e.g., '1 John')
  const normalized = name.replace(/\s+/g, ' ').trim();
  return BIBLE_METADATA[normalized];
}

