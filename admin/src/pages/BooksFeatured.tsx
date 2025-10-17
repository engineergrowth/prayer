import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, BookOpen, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  imageUrl: string;
  amazonLink: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const BooksFeatured = () => {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const fetchBooks = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/books`);
      setBooks(response.data.books);
    } catch (error) {
      console.error('Failed to fetch books:', error);
      toast({
        title: 'Error',
        description: 'Failed to load books',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  const toggleFeatured = async (id: string, currentStatus: boolean) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.put(`${API_URL}/books/${id}`, {
        isFeatured: !currentStatus,
        featuredOrder: null,
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Update local state
      setBooks(books.map(item =>
        item.id === id ? { ...item, isFeatured: !currentStatus } : item
      ));

      toast({
        title: 'Success',
        description: `Book ${!currentStatus ? 'marked as featured' : 'removed from featured'}`,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update featured status',
        variant: 'destructive',
      });
    }
  };

  const filteredBooks = books.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.author.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredBooks = filteredBooks.filter((b) => b.isFeatured);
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
          {loading ? (
            <div className="text-center py-12">
              <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
              <h3 className="text-lg font-semibold mb-2">Loading books...</h3>
            </div>
          ) : (
            <>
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
                            onClick={() => toggleFeatured(item.id, item.isFeatured)}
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
                            variant={item.isFeatured ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => toggleFeatured(item.id, item.isFeatured)}
                            className="gap-2 ml-4"
                          >
                            {item.isFeatured ? (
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default BooksFeatured;
