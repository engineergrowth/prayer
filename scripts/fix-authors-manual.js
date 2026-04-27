#!/usr/bin/env node
/**
 * Script to fix book authors with manual mapping
 * Usage: node fix-authors-manual.js
 */

const fs = require('fs');
const path = require('path');

// Manual mapping of book titles to authors (from books2.txt)
const bookAuthors = {
  'Crazy Love: Overwhelmed by a Relentless God': 'Francis Chan',
  'The Purpose Driven Life: What on Earth Am I Here For?': 'Rick Warren',
  'Not a Fan: Becoming a Completely Committed Follower of Jesus': 'Kyle Idleman',
  'Radical: Taking Back Your Faith from the American Dream': 'David Platt',
  'Live No Lies: Recognize and Resist the Three Enemies That Sabotage Your Peace': 'John Mark Comer',
  'What\'s So Amazing About Grace?': 'Philip Yancey',
  'You Were Made for This Moment': 'Max Lucado',
  'When Strivings Cease': 'Ruth Chou Simons',
  'The Case for Christ': 'Lee Strobel',
  'More Than a Carpenter': 'Josh McDowell',
  'Mere Christianity': 'C.S. Lewis',
  'The Reason for God': 'Tim Keller',
  'Gentle and Lowly': 'Dane Ortlund',
  'Emotionally Healthy Spirituality': 'Peter Scazzero',
  'Fervent': 'Priscilla Shirer',
  'The Pursuit of God': 'A.W. Tozer',
  'Rhythms of Renewal': 'Rebekah Lyons',
  'Get Out of Your Head': 'Jennie Allen',
  'Find Your People': 'Jennie Allen',
  'The Soul of Shame': 'Curt Thompson',
  'Try Softer': 'Aundi Kolber',
  'Anxious for Nothing': 'Max Lucado',
  'I Guess I Haven\'t Learned That Yet': 'Shauna Niequist',
  'Good Boundaries and Goodbyes': 'Lysa TerKeurst',
  'Prayer in the Night': 'Tish Harrison Warren',
  'Practicing the Way': 'John Mark Comer',
  'Garden City': 'John Mark Comer',
  'Holy Ambition': 'Chip Ingram',
  'The Insanity of God': 'Nik Ripken',
  'The Cross and the Switchblade': 'David Wilkerson',
  'Chasing the Dragon': 'Jackie Pullinger',
  'Be the Bridge': 'Latasha Morrison',
  'Just Mercy': 'Bryan Stevenson',
  'Reading While Black': 'Esau McCaulley',
  'Crazy Faith': 'Michael Todd',
  'Relationship Goals': 'Michael Todd',
  'The Tech-Wise Family': 'Andy Crouch',
  'Analog Christian': 'Jay Y. Kim',
  'The Ruthless Elimination of Hurry': 'John Mark Comer',
  'Knowing God': 'J.I. Packer',
  'The Holiness of God': 'R.C. Sproul',
  'Desiring God': 'John Piper',
  'The Cross of Christ': 'John Stott',
  'The Divine Conspiracy': 'Dallas Willard',
  'The Knowledge of the Holy': 'A.W. Tozer',
  'The Pursuit of Holiness': 'Jerry Bridges',
  'The Cost of Discipleship': 'Dietrich Bonhoeffer',
  'The Normal Christian Life': 'Watchman Nee',
  'Streams in the Desert': 'L.B. Cowman',
  'My Utmost for His Highest': 'Oswald Chambers',
  'The Practice of the Presence of God': 'Brother Lawrence',
};

// Generate SQL UPDATE statements for authors
function generateAuthorUpdateSQL() {
  const statements = [];

  for (const [title, author] of Object.entries(bookAuthors)) {
    const escapedAuthor = author.replace(/'/g, "''");
    const escapedTitle = title.replace(/'/g, "''");

    statements.push(
      `UPDATE "Book" SET author = '${escapedAuthor}' WHERE title = '${escapedTitle}';`
    );
  }

  return statements.join('\n\n');
}

// Main
console.log(`Generating author updates for ${Object.keys(bookAuthors).length} books\n`);

const sql = generateAuthorUpdateSQL();
const outputPath = path.join(__dirname, 'fix-authors.sql');
fs.writeFileSync(outputPath, sql);
console.log(`SQL statements written to: ${outputPath}`);
console.log(`\nTotal author updates: ${Object.keys(bookAuthors).length}`);
