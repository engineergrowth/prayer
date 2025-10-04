import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, BookOpen } from 'lucide-react';

// TODO: Replace with actual data from backend
const mockBooks = [
  {
    id: 1,
    title: 'Journey of Faith',
    author: 'John Wesley',
    featured: true,
  },
  {
    id: 2,
    title: 'The Prayer Life',
    author: 'Andrew Murray',
    featured: true,
  },
  {
    id: 3,
    title: 'Mere Christianity',
    author: 'C.S. Lewis',
    featured: false,
  },
];

const BooksFeatured = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const toggleFeatured = (id: number) => {
    // TODO: Call backend API to toggle featured status
    console.log('Toggling featured status for book:', id);
  };

  const filteredBooks = mockBooks.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.author.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredBooks = filteredBooks.filter((b) => b.featured);
  const allBooks = filteredBooks;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Books</h1>
        <p className="text-muted-foreground mt-1">
          Manage which books appear as featured in the app
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search books..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-4">Currently Featured ({featuredBooks.length})</h3>
            <div className="space-y-3">
              {featuredBooks.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No featured books yet
                </div>
              ) : (
                featuredBooks.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>{item.author}</CardDescription>
                      </div>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => toggleFeatured(item.id)}
                        className="gap-2 ml-4"
                      >
                        <Star className="h-4 w-4 fill-current" />
                        Featured
                      </Button>
                    </CardHeader>
                  </Card>
                ))
              )}
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4">All Books</h3>
            <div className="space-y-3">
              {allBooks.length === 0 ? (
                <div className="text-center py-8">
                  <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No books found</p>
                </div>
              ) : (
                allBooks.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>{item.author}</CardDescription>
                      </div>
                      <Button
                        variant={item.featured ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => toggleFeatured(item.id)}
                        className="gap-2 ml-4"
                      >
                        {item.featured ? (
                          <>
                            <Star className="h-4 w-4 fill-current" />
                            Featured
                          </>
                        ) : (
                          <>
                            <StarOff className="h-4 w-4" />
                            Make Featured
                          </>
                        )}
                      </Button>
                    </CardHeader>
                  </Card>
                ))
              )}
            </div>
          </div>
          <p className="text-sm text-muted-foreground text-center">
            // TODO: Connect to backend API to manage featured books
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default BooksFeatured;
