import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Search, Edit, Trash2, Music as MusicIcon, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface Music {
  id: string;
  artist: string;
  song: string;
  youtubeUrl: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const LiveMusic = () => {
  const [music, setMusic] = useState<Music[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    artist: '',
    song: '',
    youtubeUrl: '',
    isFeatured: false,
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  // API Functions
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

  const createMusic = async (musicData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.post(`${API_URL}/live-music`, musicData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.music;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to create music');
    }
  };

  const updateMusic = async (id: string, musicData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.put(`${API_URL}/live-music/${id}`, musicData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.music;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to update music');
    }
  };

  const deleteMusic = async (id: string) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.delete(`${API_URL}/live-music/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to delete music');
    }
  };

  // Load music on component mount
  useEffect(() => {
    fetchMusic();
  }, []);

  const handleDelete = (id: string) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedItem) return;

    try {
      await deleteMusic(selectedItem);
      setMusic(music.filter(item => item.id !== selectedItem));
      toast({
        title: 'Success',
        description: 'Music deleted successfully',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedItem(null);
    }
  };

  const handleEdit = (item: Music) => {
    setFormData({
      artist: item.artist,
      song: item.song,
      youtubeUrl: item.youtubeUrl,
      isFeatured: item.isFeatured,
    });
    setSelectedItem(item.id);
    setEditDialogOpen(true);
  };

  const handleAddNew = () => {
    setFormData({
      artist: '',
      song: '',
      youtubeUrl: '',
      isFeatured: false,
    });
    setSelectedItem(null);
    setEditDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.artist || !formData.song || !formData.youtubeUrl) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const musicData = {
        ...formData,
        // featuredOrder will be managed in the Featured Music section
        featuredOrder: null,
      };

      if (selectedItem) {
        // Update existing music
        const updatedMusic = await updateMusic(selectedItem, musicData);
        setMusic(music.map(item => item.id === selectedItem ? updatedMusic : item));
        toast({
          title: 'Success',
          description: 'Music updated successfully',
        });
      } else {
        // Create new music
        const newMusic = await createMusic(musicData);
        setMusic([newMusic, ...music]);
        toast({
          title: 'Success',
          description: 'Music created successfully',
        });
      }

      setEditDialogOpen(false);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredMusic = music.filter((item) =>
    item.song.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Live Worship Management</h1>
          <p className="text-muted-foreground mt-1">
            Add live worship concert videos to the library
          </p>
        </div>
        <Button className="gap-2" onClick={handleAddNew}>
          <Plus className="h-4 w-4" />
          Add Live Music
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by song or artist..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
              <h3 className="text-lg font-semibold mb-2">Loading music...</h3>
            </div>
          ) : filteredMusic.length === 0 ? (
            <div className="text-center py-12">
              <MusicIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No music found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try adjusting your search' : 'Get started by adding your first music track'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Song</TableHead>
                  <TableHead>Artist</TableHead>
                  <TableHead>YouTube URL</TableHead>
                  <TableHead>Featured</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMusic.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.song}</TableCell>
                    <TableCell>{item.artist}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      <a
                        href={item.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {item.youtubeUrl}
                      </a>
                    </TableCell>
                    <TableCell>
                      {item.isFeatured ? (
                        <Badge variant="default">Featured</Badge>
                      ) : (
                        <Badge variant="secondary">Regular</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(item)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit/Add Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedItem ? 'Edit Music' : 'Add New Music'}</DialogTitle>
            <DialogDescription>
              Fill in the music details below
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="song">Song Title *</Label>
              <Input
                id="song"
                value={formData.song}
                onChange={(e) => setFormData({ ...formData, song: e.target.value })}
                placeholder="Enter song title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="artist">Artist *</Label>
              <Input
                id="artist"
                value={formData.artist}
                onChange={(e) => setFormData({ ...formData, artist: e.target.value })}
                placeholder="Enter artist name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="youtubeUrl">YouTube URL *</Label>
              <Input
                id="youtubeUrl"
                value={formData.youtubeUrl}
                onChange={(e) => setFormData({ ...formData, youtubeUrl: e.target.value })}
                placeholder="https://youtube.com/watch?v=..."
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isFeatured"
                  checked={formData.isFeatured}
                  onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                  className="rounded"
                />
                <Label htmlFor="isFeatured">Featured Music</Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Mark this music as featured. Order can be managed in the Featured Music section.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {selectedItem ? 'Saving...' : 'Creating...'}
                </>
              ) : (
                selectedItem ? 'Save Changes' : 'Add Music'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this music? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LiveMusic;
