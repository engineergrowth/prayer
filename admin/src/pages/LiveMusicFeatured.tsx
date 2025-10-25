import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, Music as MusicIcon, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface Music {
  id: string;
  song: string;
  artist: string;
  youtubeUrl: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const LiveMusicFeatured = () => {
  const [music, setMusic] = useState<Music[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const fetchMusic = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/live-music`);
      setMusic(response.data.music);
    } catch (error) {
      console.error('Failed to fetch music:', error);
      toast({
        title: 'Error',
        description: 'Failed to load music',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMusic();
  }, []);

  const toggleFeatured = async (id: string, currentStatus: boolean) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.put(`${API_URL}/live-music/${id}`, {
        isFeatured: !currentStatus,
        featuredOrder: null,
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Update local state
      setMusic(music.map(item =>
        item.id === id ? { ...item, isFeatured: !currentStatus } : item
      ));

      toast({
        title: 'Success',
        description: `Music ${!currentStatus ? 'marked as featured' : 'removed from featured'}`,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update featured status',
        variant: 'destructive',
      });
    }
  };

  const filteredMusic = music.filter((item) =>
    item.song.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredMusic = filteredMusic.filter((m) => m.isFeatured);
  const allMusic = filteredMusic;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Live Worship</h1>
        <p className="text-muted-foreground mt-1">
          Manage which live worship videos appear as featured in the app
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
          {loading ? (
            <div className="text-center py-12">
              <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
              <h3 className="text-lg font-semibold mb-2">Loading music...</h3>
            </div>
          ) : (
            <>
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
                            <CardTitle className="text-base">{item.song}</CardTitle>
                            <CardDescription>{item.artist}</CardDescription>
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
                            <CardTitle className="text-base">{item.song}</CardTitle>
                            <CardDescription>{item.artist}</CardDescription>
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

export default LiveMusicFeatured;
