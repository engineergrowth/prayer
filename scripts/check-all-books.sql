-- First, let's see ALL books to check what titles/authors exist
SELECT 
  id,
  title,
  author,
  LEFT(description, 80) as description_preview
FROM "Book"
ORDER BY title
LIMIT 20;
