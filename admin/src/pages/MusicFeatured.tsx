import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, Music as MusicIcon } from 'lucide-react';

// TODO: Replace with actual data from backend
const mockMusic = [
  {
    id: 1,
    title: 'Amazing Grace',
    artist: 'Worship Team',
    album: 'Sunday Worship Vol. 1',
    featured: true,
  },
  {
    id: 2,
    title: 'How Great Thou Art',
    artist: 'Choir',
    album: 'Hymns of Faith',
    featured: false,
  },
  {
    id: 3,
    title: 'Blessed Assurance',
    artist: 'Worship Team',
    album: 'Sunday Worship Vol. 2',
    featured: true,
  },
];

const MusicFeatured = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const toggleFeatured = (id: number) => {
    // TODO: Call backend API to toggle featured status
    console.log('Toggling featured status for music:', id);
  };

  const filteredMusic = mockMusic.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredMusic = filteredMusic.filter((m) => m.featured);
  const allMusic = filteredMusic;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Music</h1>
        <p className="text-muted-foreground mt-1">
          Manage which music tracks appear as featured in the app
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search music..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-4">Currently Featured ({featuredMusic.length})</h3>
            <div className="space-y-3">
              {featuredMusic.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No featured music yet
                </div>
              ) : (
                featuredMusic.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.artist} • {item.album}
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
            <h3 className="text-lg font-semibold mb-4">All Music</h3>
            <div className="space-y-3">
              {allMusic.length === 0 ? (
                <div className="text-center py-8">
                  <MusicIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No music found</p>
                </div>
              ) : (
                allMusic.map((item) => (
                  <Card key={item.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.artist} • {item.album}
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
            // TODO: Connect to backend API to manage featured music
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default MusicFeatured;
