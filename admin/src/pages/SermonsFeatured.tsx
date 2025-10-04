import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, Church } from 'lucide-react';

// TODO: Replace with actual data from backend
const mockSermons = [
  {
    id: 1,
    title: 'The Power of Faith',
    speaker: 'Pastor John Smith',
    date: '2024-03-10',
    scripture: 'Hebrews 11:1-6',
    featured: true,
  },
  {
    id: 2,
    title: 'Grace and Mercy',
    speaker: 'Pastor Sarah Johnson',
    date: '2024-03-03',
    scripture: 'Ephesians 2:8-9',
    featured: true,
  },
  {
    id: 3,
    title: 'Walking in Love',
    speaker: 'Pastor Michael Brown',
    date: '2024-02-25',
    scripture: '1 Corinthians 13',
    featured: false,
  },
];

const SermonsFeatured = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const toggleFeatured = (id: number) => {
    // TODO: Call backend API to toggle featured status
    console.log('Toggling featured status for sermon:', id);
  };

  const filteredSermons = mockSermons.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.speaker.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.scripture.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredSermons = filteredSermons.filter((s) => s.featured);
  const allSermons = filteredSermons;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Sermons</h1>
        <p className="text-muted-foreground mt-1">
          Manage which sermons appear as featured in the app
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search sermons..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-4">Currently Featured ({featuredSermons.length})</h3>
            <div className="space-y-3">
              {featuredSermons.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No featured sermons yet
                </div>
              ) : (
                featuredSermons.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.speaker} • {item.date} • {item.scripture}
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
            <h3 className="text-lg font-semibold mb-4">All Sermons</h3>
            <div className="space-y-3">
              {allSermons.length === 0 ? (
                <div className="text-center py-8">
                  <Church className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No sermons found</p>
                </div>
              ) : (
                allSermons.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.speaker} • {item.date} • {item.scripture}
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
            // TODO: Connect to backend API to manage featured sermons
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default SermonsFeatured;
