#!/usr/bin/env node
/**
 * Script to fix book authors from books2.txt
 * Usage: node fix-authors.js
 */

const fs = require('fs');
const path = require('path');

// Manual mapping of books from books2.txt to exact database titles
const bookMappings = {
  'Crazy Love': 'Crazy Love: Overwhelmed by a Relentless God',
  'The Purpose Driven Life': 'The Purpose Driven Life: What on Earth Am I Here For?',
  'Not a Fan': 'Not a Fan: Becoming a Completely Committed Follower of Jesus',
  'Radical': 'Radical: Taking Back Your Faith from the American Dream',
  'Live No Lies': 'Live No Lies: Recognize and Resist the Three Enemies That Sabotage Your Peace',
  'What\'s So Amazing About Grace?': 'What\'s So Amazing About Grace?',
  'You Were Made for This Moment': 'You Were Made for This Moment',
  'When Strivings Cease': 'When Strivings Cease',
  'The Case for Christ': 'The Case for Christ',
  'More Than a Carpenter': 'More Than a Carpenter',
  'Mere Christianity': 'Mere Christianity',
  'The Reason for God': 'The Reason for God',
  'Gentle and Lowly': 'Gentle and Lowly',
  'Emotionally Healthy Spirituality': 'Emotionally Healthy Spirituality',
  'Fervent': 'Fervent',
  'The Pursuit of God': 'The Pursuit of God',
  'Rhythms of Renewal': 'Rhythms of Renewal',
  'Get Out of Your Head': 'Get Out of Your Head',
  'Find Your People': 'Find Your People',
  'The Soul of Shame': 'The Soul of Shame',
  'Try Softer': 'Try Softer',
  'Anxious for Nothing': 'Anxious for Nothing',
  'I Guess I Haven\'t Learned That Yet': 'I Guess I Haven\'t Learned That Yet',
  'Good Boundaries and Goodbyes': 'Good Boundaries and Goodbyes',
  'Prayer in the Night': 'Prayer in the Night',
  'Practicing the Way': 'Practicing the Way',
  'Garden City': 'Garden City',
  'Holy Ambition': 'Holy Ambition',
  'The Insanity of God': 'The Insanity of God',
  'The Cross and the Switchblade': 'The Cross and the Switchblade',
  'Chasing the Dragon': 'Chasing the Dragon',
  'Be the Bridge': 'Be the Bridge',
  'Just Mercy': 'Just Mercy',
  'Reading While Black': 'Reading While Black',
  'Crazy Faith': 'Crazy Faith',
  'Relationship Goals': 'Relationship Goals',
  'The Tech-Wise Family': 'The Tech-Wise Family',
  'Analog Christian': 'Analog Christian',
  'The Ruthless Elimination of Hurry': 'The Ruthless Elimination of Hurry',
  'Knowing God': 'Knowing God',
  'The Holiness of God': 'The Holiness of God',
  'Desiring God': 'Desiring God',
  'The Cross of Christ': 'The Cross of Christ',
  'The Divine Conspiracy': 'The Divine Conspiracy',
  'The Knowledge of the Holy': 'The Knowledge of the Holy',
  'The Pursuit of Holiness': 'The Pursuit of Holiness',
  'The Cost of Discipleship': 'The Cost of Discipleship',
  'The Normal Christian Life': 'The Normal Christian Life',
  'Streams in the Desert': 'Streams in the Desert',
  'My Utmost for His Highest': 'My Utmost for His Highest',
  'The Practice of the Presence of God': 'The Practice of the Presence of God',
};

// Parse books2.txt for authors
function parseAuthors(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const books = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line || line.startsWith('💖') || line.startsWith('🌱') ||
        line.startsWith('🧭') || line.startsWith('📚') || line.startsWith('📜') ||
        line.startsWith('(') || line === '=') {
      i++;
      continue;
    }

    if (line.includes(' by ')) {
      const byIndex = line.indexOf(' by ');
      const title = line.substring(0, byIndex).trim();
      const afterBy = line.substring(byIndex + 4);

      // Extract author - everything between "by " and the first sentence of description
      // The description starts after the author's full name
      const words = afterBy.split(' ');

      // Look for where the description starts (usually after a period or when we see common first words)
      let authorEndIndex = 0;
      for (let j = 0; j < words.length; j++) {
        const word = words[j];
        // Description usually starts with verbs or common description starters
        if (word.match(/^(opens|wrote|asks|makes|takes|goes|writes|was|started|moved|is|talks|isn't|burned|works|doesn't|put)/i)) {
          authorEndIndex = j;
          break;
        }
        // If we hit a period, the next word likely starts the description
        if (words[j-1] && words[j-1].endsWith('.')) {
          authorEndIndex = j;
          break;
        }
      }

      const author = words.slice(0, authorEndIndex).join(' ').replace(/\.$/, '').trim();

      if (title && author) {
        const dbTitle = bookMappings[title] || title;
        books.push({ title: dbTitle, originalTitle: title, author });
      }
    }

    i++;
  }

  return books;
}

// Generate SQL UPDATE statements for authors
function generateAuthorUpdateSQL(books) {
  const statements = [];

  for (const book of books) {
    const escapedAuthor = book.author.replace(/'/g, "''");
    const escapedTitle = book.title.replace(/'/g, "''");

    statements.push(
      `UPDATE "Book" SET author = '${escapedAuthor}' WHERE title = '${escapedTitle}';`
    );
  }

  return statements.join('\n\n');
}

// Main
const booksFilePath = path.join(__dirname, '..', 'books2.txt');
const books = parseAuthors(booksFilePath);

console.log(`Parsed ${books.length} books with authors from books2.txt\n`);

// Show what we found
console.log('Authors found:');
books.forEach(book => {
  console.log(`  ${book.originalTitle} -> ${book.author}`);
});
console.log('');

const sql = generateAuthorUpdateSQL(books);
const outputPath = path.join(__dirname, 'fix-authors.sql');
fs.writeFileSync(outputPath, sql);
console.log(`SQL statements written to: ${outputPath}`);
console.log(`\nTotal author updates: ${books.length}`);
