-- Check if the book descriptions were updated
-- This will show the title, author, and first 100 chars of description

SELECT 
  title,
  author,
  LEFT(description, 100) as description_preview
FROM "Book"
WHERE 
  title ILIKE '%Crazy Love%' OR
  title ILIKE '%Purpose Driven Life%' OR
  title ILIKE '%Not a Fan%' OR
  title ILIKE '%Radical%' OR
  title ILIKE '%Gentle and Lowly%'
ORDER BY title;
