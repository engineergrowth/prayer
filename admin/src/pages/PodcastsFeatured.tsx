import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, Mic } from 'lucide-react';

// TODO: Replace with actual data from backend
const mockPodcasts = [
  {
    id: 1,
    title: 'Weekly Devotional - Episode 12',
    host: 'Pastor Mark',
    date: '2024-03-15',
    featured: true,
  },
  {
    id: 2,
    title: 'Bible Study Series - John 3',
    host: 'Teacher Anne',
    date: '2024-03-08',
    featured: false,
  },
  {
    id: 3,
    title: 'Faith & Fellowship',
    host: 'Community Leaders',
    date: '2024-03-01',
    featured: true,
  },
];

const PodcastsFeatured = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const toggleFeatured = (id: number) => {
    // TODO: Call backend API to toggle featured status
    console.log('Toggling featured status for podcast:', id);
  };

  const filteredPodcasts = mockPodcasts.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.host.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredPodcasts = filteredPodcasts.filter((p) => p.featured);
  const allPodcasts = filteredPodcasts;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Podcasts</h1>
        <p className="text-muted-foreground mt-1">
          Manage which podcasts appear as featured in the app
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search podcasts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-4">Currently Featured ({featuredPodcasts.length})</h3>
            <div className="space-y-3">
              {featuredPodcasts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No featured podcasts yet
                </div>
              ) : (
                featuredPodcasts.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.host} • {item.date}
                        </CardDescription>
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
            <h3 className="text-lg font-semibold mb-4">All Podcasts</h3>
            <div className="space-y-3">
              {allPodcasts.length === 0 ? (
                <div className="text-center py-8">
                  <Mic className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No podcasts found</p>
                </div>
              ) : (
                allPodcasts.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.host} • {item.date}
                        </CardDescription>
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
            // TODO: Connect to backend API to manage featured podcasts
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default PodcastsFeatured;
