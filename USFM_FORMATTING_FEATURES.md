# USFM Formatting Features - Complete Implementation

## Overview
We now support **ALL** USFM formatting features found in the BSB (Berean Standard Bible) USFM files, maximizing their presentation potential.

---

## ✅ Fully Supported Features

### 1. **Headings & Titles**

| USFM Marker | Feature | Example | Frontend Style |
|-------------|---------|---------|----------------|
| `\ms` | Major Section | "BOOK I" (Psalms) | Extra large, bold, primary color, letter-spaced |
| `\mr` | Major Reference | "Psalms 1—41" | Italic, primary color |
| `\s1` | Section Heading | "The Creation" | Large, bold, primary color |
| `\s2` | Subheading | "The First Day" | Medium, semi-bold, primary color |
| `\d` | Psalm Title | "A Psalm of David" | Italic, gray |

**Example Output:**
```
BOOK I
Psalms 1—41

The Creation
(John 1:1–5; Hebrews 11:1–3)

The First Day
```

---

### 2. **Poetry Formatting**

| USFM Marker | Feature | Rendering |
|-------------|---------|-----------|
| `\q1` | Poetry Line 1 | Normal indentation |
| `\q2` | Poetry Line 2 | 2em left indent |
| `\qr` | Right-aligned | "Selah" (special spacing) |
| `\qa` | Acrostic | Acrostic letter headings |
| `\b` | Poetry Break | Blank line for spacing |

**Example (Psalm 1):**
```
¹Blessed is the man
  who does not walk in the counsel of the wicked,
or set foot on the path of sinners,
  or sit in the seat of mockers.

²But his delight is in the Law of the LORD...
```

**Example with Selah (Psalm 3:2):**
```
²Many say of me,
  "God will not deliver him."
        Selah
```

---

### 3. **Lists**

| USFM Marker | Feature | Rendering |
|-------------|---------|-----------|
| `\li1` | List Item | Bulleted list with verse numbers |

**Example (Genesis 2:11-14 - Rivers of Eden):**
```
  • ¹¹The name of the first river is Pishon...
  • ¹³The name of the second river is Gihon...
  • ¹⁴The name of the third river is Hiddekel...
```

---

### 4. **Paragraphs**

| USFM Marker | Feature |
|-------------|---------|
| `\p` | Normal paragraph |
| `\pi1` | Indented paragraph |

**Natural paragraph breaks** based on the actual Bible text structure, not artificial grouping.

---

### 5. **Cross-References**

| USFM Marker | Feature | Rendering |
|-------------|---------|-----------|
| `\r` | Cross-reference | Small, italic, gray text |

**Example:**
```
The Creation
(John 1:1–5; Hebrews 11:1–3)
```

---

### 6. **Divine Name**

| USFM Marker | Feature | Handling |
|-------------|---------|----------|
| `\nd` | Divine Name | Automatically preserved as "LORD" |

---

### 7. **Footnotes**

| USFM Marker | Feature | Handling |
|-------------|---------|----------|
| `\f` | Footnotes | Automatically stripped from display text |

All footnote markers (`\fr`, `\ft`, `\fqa`) are cleaned during parsing to keep verse text clean.

---

## Frontend Styling Summary

### Typography Hierarchy
- **Major Sections**: fontSize + 6, bold, letter-spaced (BOOK I)
- **Main Headings**: fontSize + 4, bold (The Creation)
- **Subheadings**: fontSize + 2, semi-bold (The First Day)
- **Psalm Titles**: fontSize - 2, italic, gray (A Psalm of David)
- **Cross-refs**: fontSize - 3, italic, gray
- **Body Text**: fontSize (base: 18sp)

### Colors
- **Primary Color**: All headings, verse numbers, list bullets
- **Gray Tones**: Descriptive text, cross-references
- **Highlighted**: Verses with notes get background highlight

---

## Example Chapters

### Genesis 1 (Narrative with Headings)
```
The Creation
(John 1:1–5; Hebrews 11:1–3)

¹In the beginning God created the heavens and the earth.

²Now the earth was formless and void...

The First Day

³And God said, "Let there be light," and there was light.
```

### Genesis 2:23 (Embedded Poetry)
```
²³And the man said:
"This is now bone of my bones
  and flesh of my flesh;
she shall be called 'woman,'
  for out of man she was taken."
```

### Psalm 1 (Pure Poetry)
```
BOOK I
Psalms 1—41

The Two Paths
(Matthew 5:3–12; Luke 6:20–23)

¹Blessed is the man
  who does not walk in the counsel of the wicked,
or set foot on the path of sinners,
  or sit in the seat of mockers.

²But his delight is in the Law of the LORD,
  and on His law he meditates day and night.
```

### Psalm 3 (With Descriptive Title)
```
Deliver Me, O LORD!
(2 Samuel 15:13–29)
A Psalm of David, when he fled from his son Absalom.

¹O LORD, how my foes have increased!
  How many rise up against me!
²Many say of me,
  "God will not deliver him."
        Selah
```

---

## Technical Implementation

### Bible-API Parser (`usfm-parser.ts`)
- Reads 66 `.usfm` files
- Parses all USFM markers
- Outputs semantic HTML with classes:
  - `<h1 class="major-section">`
  - `<h2>`, `<h3>`
  - `<p class="cross-ref">`, `<p class="psalm-title">`
  - `<div class="poetry">`, `<div class="poetry-right">`
  - `<ul class="bible-list">`, `<li>`
  - `<div class="poetry-break">`, `<div class="blank-line">`

### Frontend (`chapter_content_page.dart`)
- Converts HTML to internal markers
- Applies rich text styling
- Makes verses interactive (tap for notes/explore/companion)
- Highlights verses with notes

---

## Compatibility

✅ **BSB (USFM)** - All features supported  
✅ **WEB (USFX)** - Paragraph structure preserved  
✅ **KJV (OSIS)** - Paragraph structure preserved  

**Future Bible versions**: As long as they output similar HTML tags, they'll render beautifully with zero frontend changes!

---

## Benefits

1. **Rich Typography** - Proper hierarchy and visual structure
2. **Poetry Preservation** - Poetic books like Psalms display correctly with indentation
3. **Contextual Headings** - Section titles help readers navigate
4. **List Formatting** - Lists (like rivers in Genesis 2) are properly bulleted
5. **Cross-References** - Related passages shown for deeper study
6. **Descriptive Titles** - Psalm contexts provided (e.g., "when David fled from Absalom")
7. **Natural Breaks** - Proper spacing in poetry with `\b` markers

---

## What's Next?

When you find better USFM sources for KJV or other translations:
1. Just add them to `bible-api/data/`
2. Update the `USFMParser` mapping in `bible-api/src/parsers/usfm-parser.ts`
3. **No frontend changes needed!** ✨

The system is now fully equipped to handle professional-grade Bible formatting! 🎉

