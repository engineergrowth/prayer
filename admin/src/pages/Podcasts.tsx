import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { Plus, Search, Edit, Trash2, Podcast, Upload, X, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface Podcast {
  id: string;
  title: string;
  creators: string;
  description: string;
  imageUrl: string;
  youtubeUrl: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const Podcasts = () => {
  const [podcasts, setPodcasts] = useState<Podcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    creators: '',
    description: '',
    imageUrl: '',
    youtubeUrl: '',
    isFeatured: false,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const { toast } = useToast();

  // API Functions
  const fetchPodcasts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/podcasts`);
      setPodcasts(response.data.podcasts);
    } catch (error) {
      console.error('Failed to fetch podcasts:', error);
      toast({
        title: 'Error',
        description: 'Failed to load podcasts',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const createPodcast = async (podcastData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }
      
      const response = await axios.post(`${API_URL}/podcasts`, podcastData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.podcast;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to create podcast');
    }
  };

  const updatePodcast = async (id: string, podcastData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }
      
      const response = await axios.put(`${API_URL}/podcasts/${id}`, podcastData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.podcast;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to update podcast');
    }
  };

  const deletePodcast = async (id: string) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }
      
      await axios.delete(`${API_URL}/podcasts/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to delete podcast');
    }
  };

  // Load podcasts on component mount
  useEffect(() => {
    fetchPodcasts();
  }, []);

  const handleDelete = (id: string) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedItem) return;
    
    try {
      await deletePodcast(selectedItem);
      setPodcasts(podcasts.filter(podcast => podcast.id !== selectedItem));
      toast({
        title: 'Success',
        description: 'Podcast deleted successfully',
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

  const handleEdit = (podcast: Podcast) => {
    setFormData({
      title: podcast.title,
      creators: podcast.creators,
      description: podcast.description,
      imageUrl: podcast.imageUrl,
      youtubeUrl: podcast.youtubeUrl,
      isFeatured: podcast.isFeatured,
    });
    setImagePreview(podcast.imageUrl);
    setImageFile(null);
    setSelectedItem(podcast.id);
    setEditDialogOpen(true);
  };

  const handleAddNew = () => {
    setFormData({
      title: '',
      creators: '',
      description: '',
      imageUrl: '',
      youtubeUrl: '',
      isFeatured: false,
    });
    setImagePreview(null);
    setImageFile(null);
    setSelectedItem(null);
    setEditDialogOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    if (!file) return;

    setIsUploading(true);
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      // Upload file to backend API (which then uploads to R2)
      const uploadResponse = await axios.post(`${API_URL}/podcasts/upload`, file, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': file.type,
          'X-File-Name': file.name,
        },
      });

      const { publicUrl } = uploadResponse.data;

      setFormData(prev => ({ ...prev, imageUrl: publicUrl }));
      setImagePreview(publicUrl);
      setImageFile(file);
      toast({
        title: 'Success',
        description: 'Image uploaded successfully',
      });
    } catch (error: any) {
      console.error('Image upload failed:', error);
      toast({
        title: 'Upload Failed',
        description: error.message || 'Failed to upload image',
        variant: 'destructive',
      });
      setSelectedFileName(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFileName(file.name);
      handleImageUpload(file);
    }
  };

  const removeImage = () => {
    setFormData(prev => ({ ...prev, imageUrl: '' }));
    setImagePreview(null);
    setImageFile(null);
    setSelectedFileName(null);
  };

  const handleSave = async () => {
    if (!formData.title || !formData.creators || !formData.description || !formData.imageUrl || !formData.youtubeUrl) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const podcastData = {
        ...formData,
        // featuredOrder will be managed in the Featured Podcasts section
        featuredOrder: null,
      };

      if (selectedItem) {
        // Update existing podcast
        const updatedPodcast = await updatePodcast(selectedItem, podcastData);
        setPodcasts(podcasts.map(podcast => podcast.id === selectedItem ? updatedPodcast : podcast));
        toast({
          title: 'Success',
          description: 'Podcast updated successfully',
        });
      } else {
        // Create new podcast
        const newPodcast = await createPodcast(podcastData);
        setPodcasts([newPodcast, ...podcasts]);
        toast({
          title: 'Success',
          description: 'Podcast created successfully',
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

  const filteredPodcasts = podcasts.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.creators.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Podcasts Management</h1>
          <p className="text-muted-foreground mt-1">
            Add podcasts to the library
          </p>
        </div>
        <Button className="gap-2" onClick={handleAddNew}>
          <Plus className="h-4 w-4" />
          Add Podcast
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by title or creators..."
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
              <h3 className="text-lg font-semibold mb-2">Loading podcasts...</h3>
            </div>
          ) : filteredPodcasts.length === 0 ? (
            <div className="text-center py-12">
              <Podcast className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No podcasts found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try adjusting your search' : 'Get started by adding your first podcast'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cover</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Creators</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Featured</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPodcasts.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.imageUrl ? (
                        <div>
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-12 h-16 object-cover rounded"
                            onError={(e) => {
                              console.error('Image failed to load:', item.imageUrl);
                              // Show placeholder for missing images
                              const img = e.target as HTMLImageElement;
                              img.style.display = 'none';
                              const parent = img.parentElement;
                              if (parent) {
                                parent.innerHTML = '<div class="w-12 h-16 bg-gray-200 rounded flex items-center justify-center"><span class="text-xs text-gray-500">No Image</span></div>';
                              }
                            }}
                            onLoad={() => console.log('Image loaded successfully:', item.imageUrl)}
                          />
                          <div className="text-xs text-gray-500 mt-1 truncate max-w-20">
                            {item.imageUrl.substring(0, 30)}...
                          </div>
                        </div>
                      ) : (
                        <div className="w-12 h-16 bg-gray-200 rounded flex items-center justify-center">
                          <Podcast className="h-6 w-6 text-gray-400" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell>{item.creators}</TableCell>
                    <TableCell className="max-w-xs truncate">{item.description}</TableCell>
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
            <DialogTitle>{selectedItem ? 'Edit Podcast' : 'Add New Podcast'}</DialogTitle>
            <DialogDescription>
              Fill in the podcast details below
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter podcast title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="creators">Creators *</Label>
              <Input
                id="creators"
                value={formData.creators}
                onChange={(e) => setFormData({ ...formData, creators: e.target.value })}
                placeholder="Enter creators name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter podcast description"
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="image">Cover Image *</Label>
              <div className="space-y-2">
                {imagePreview ? (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Podcast cover preview"
                      className="w-32 h-48 object-cover rounded-lg border"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="absolute -top-2 -right-2"
                      onClick={removeImage}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <Upload className="mx-auto h-12 w-12 text-gray-400" />
                    <p className="mt-2 text-sm text-gray-600">Upload podcast cover image</p>
                    {selectedFileName && (
                      <p className="mt-1 text-xs text-gray-500">Selected: {selectedFileName}</p>
                    )}
                    <input
                      type="file"
                      id="image"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-2"
                      onClick={() => document.getElementById('image')?.click()}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        'Choose Image'
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="youtubeUrl">YouTube URL *</Label>
              <Input
                id="youtubeUrl"
                value={formData.youtubeUrl}
                onChange={(e) => setFormData({ ...formData, youtubeUrl: e.target.value })}
                placeholder="https://youtube.com/@channel"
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
                <Label htmlFor="isFeatured">Featured Podcast</Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Mark this podcast as featured. Order can be managed in the Featured Podcasts section.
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
                selectedItem ? 'Save Changes' : 'Add Podcast'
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
              Are you sure you want to delete this podcast? This action cannot be undone.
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

export default Podcasts;
