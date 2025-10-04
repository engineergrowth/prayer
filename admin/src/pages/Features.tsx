import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// TODO: Replace with actual data from backend
const mockFeaturedContent = {
  sermons: [
    { id: 1, title: 'The Power of Faith', speaker: 'Pastor John', featured: true },
    { id: 2, title: 'Grace and Mercy', speaker: 'Pastor Sarah', featured: true },
  ],
  music: [
    { id: 1, title: 'Amazing Grace', artist: 'Worship Team', featured: true },
  ],
  books: [
    { id: 1, title: 'Journey of Faith', author: 'Author Name', featured: true },
  ],
  podcasts: [
    { id: 1, title: 'Weekly Devotional', host: 'Host Name', featured: true },
  ],
};

const Features = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const toggleFeatured = (type: string, id: number) => {
    // TODO: Call backend API to toggle featured status
    console.log(`Toggling featured status for ${type} item:`, id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Content</h1>
        <p className="text-muted-foreground mt-1">
          Manage featured content across all categories
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search all content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="sermons">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="sermons">Sermons</TabsTrigger>
              <TabsTrigger value="music">Music</TabsTrigger>
              <TabsTrigger value="books">Books</TabsTrigger>
              <TabsTrigger value="podcasts">Podcasts</TabsTrigger>
            </TabsList>

            <TabsContent value="sermons" className="space-y-4">
              {mockFeaturedContent.sermons.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription>{item.speaker}</CardDescription>
                    </div>
                    <Button
                      variant={item.featured ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => toggleFeatured('sermon', item.id)}
                      className="gap-2"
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
              ))}
            </TabsContent>

            <TabsContent value="music" className="space-y-4">
              {mockFeaturedContent.music.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription>{item.artist}</CardDescription>
                    </div>
                    <Button
                      variant={item.featured ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => toggleFeatured('music', item.id)}
                      className="gap-2"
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
              ))}
            </TabsContent>

            <TabsContent value="books" className="space-y-4">
              {mockFeaturedContent.books.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription>{item.author}</CardDescription>
                    </div>
                    <Button
                      variant={item.featured ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => toggleFeatured('book', item.id)}
                      className="gap-2"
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
              ))}
            </TabsContent>

            <TabsContent value="podcasts" className="space-y-4">
              {mockFeaturedContent.podcasts.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription>{item.host}</CardDescription>
                    </div>
                    <Button
                      variant={item.featured ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => toggleFeatured('podcast', item.id)}
                      className="gap-2"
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
              ))}
            </TabsContent>
          </Tabs>
          <p className="text-sm text-muted-foreground mt-6 text-center">
            // TODO: Connect to backend API to manage featured content
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Features;
