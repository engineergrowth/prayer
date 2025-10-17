import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Star, StarOff, Calendar, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface Concert {
  id: string;
  artist: string;
  tourName: string | null;
  city: string;
  state: string;
  country: string;
  ticketUrl: string;
  date: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const ConcertsFeatured = () => {
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const fetchConcerts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/concerts`);
      setConcerts(response.data.concerts);
    } catch (error) {
      console.error('Failed to fetch concerts:', error);
      toast({
        title: 'Error',
        description: 'Failed to load concerts',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConcerts();
  }, []);

  const toggleFeatured = async (id: string, currentStatus: boolean) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.put(`${API_URL}/concerts/${id}`, {
        isFeatured: !currentStatus,
        featuredOrder: null,
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Update local state
      setConcerts(concerts.map(item =>
        item.id === id ? { ...item, isFeatured: !currentStatus } : item
      ));

      toast({
        title: 'Success',
        description: `Concert ${!currentStatus ? 'marked as featured' : 'removed from featured'}`,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update featured status',
        variant: 'destructive',
      });
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const filteredConcerts = concerts.filter((item) =>
    item.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.tourName && item.tourName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const featuredConcerts = filteredConcerts.filter((c) => c.isFeatured);
  const allConcerts = filteredConcerts;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Featured Concerts</h1>
        <p className="text-muted-foreground mt-1">
          Manage which concerts appear as featured in the app
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search concerts..."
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
              <h3 className="text-lg font-semibold mb-2">Loading concerts...</h3>
            </div>
          ) : (
            <>
              <div>
                <h3 className="text-lg font-semibold mb-4">Currently Featured ({featuredConcerts.length})</h3>
                <div className="space-y-3">
                  {featuredConcerts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No featured concerts yet
                    </div>
                  ) : (
                    featuredConcerts.map((item) => (
                      <Card key={item.id}>
                        <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                          <div className="flex-1">
                            <CardTitle className="text-base">{item.artist}</CardTitle>
                            <CardDescription>
                              {item.tourName && <span>{item.tourName} • </span>}
                              {item.city}, {item.state} • {formatDate(item.date)}
                            </CardDescription>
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
                <h3 className="text-lg font-semibold mb-4">All Concerts</h3>
                <div className="space-y-3">
                  {allConcerts.length === 0 ? (
                    <div className="text-center py-8">
                      <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No concerts found</p>
                    </div>
                  ) : (
                    allConcerts.map((item) => (
                      <Card key={item.id}>
                        <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                          <div className="flex-1">
                            <CardTitle className="text-base">{item.artist}</CardTitle>
                            <CardDescription>
                              {item.tourName && <span>{item.tourName} • </span>}
                              {item.city}, {item.state} • {formatDate(item.date)}
                            </CardDescription>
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

export default ConcertsFeatured;
