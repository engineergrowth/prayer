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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Search, Edit, Trash2, Calendar, Loader2, Upload, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
  imageUrl: string;
  date: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'AU', name: 'Australia' },
  { code: 'MX', name: 'Mexico' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'IT', name: 'Italy' },
  { code: 'ES', name: 'Spain' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'BR', name: 'Brazil' },
  { code: 'AR', name: 'Argentina' },
  { code: 'IN', name: 'India' },
  { code: 'JP', name: 'Japan' },
  { code: 'KR', name: 'South Korea' },
  { code: 'ZA', name: 'South Africa' },
];

const Concerts = () => {
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    artist: '',
    tourName: '',
    city: '',
    state: '',
    country: 'US',
    ticketUrl: '',
    imageUrl: '',
    date: '',
    isFeatured: false,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [artistSuggestions, setArtistSuggestions] = useState<string[]>([]);
  const [tourSuggestions, setTourSuggestions] = useState<string[]>([]);
  const [showArtistSuggestions, setShowArtistSuggestions] = useState(false);
  const [showTourSuggestions, setShowTourSuggestions] = useState(false);
  const { toast } = useToast();

  // API Functions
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

  const createConcert = async (concertData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.post(`${API_URL}/concerts`, concertData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.concert;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to create concert');
    }
  };

  const updateConcert = async (id: string, concertData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.put(`${API_URL}/concerts/${id}`, concertData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.concert;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to update concert');
    }
  };

  const deleteConcert = async (id: string) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.delete(`${API_URL}/concerts/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to delete concert');
    }
  };

  // Load concerts on component mount
  useEffect(() => {
    fetchConcerts();
  }, []);

  // Generate suggestions from existing concerts
  useEffect(() => {
    const artists = [...new Set(concerts.map(c => c.artist))].sort();
    const tours = [...new Set(concerts.map(c => c.tourName).filter(Boolean) as string[])].sort();
    setArtistSuggestions(artists);
    setTourSuggestions(tours);
  }, [concerts]);

  const handleArtistInputChange = (value: string) => {
    setFormData({ ...formData, artist: value });
    setShowArtistSuggestions(value.length > 0);
  };

  const handleTourInputChange = (value: string) => {
    setFormData({ ...formData, tourName: value });
    setShowTourSuggestions(value.length > 0);
  };

  const selectArtist = (artist: string) => {
    setFormData({ ...formData, artist });
    setShowArtistSuggestions(false);
  };

  const selectTour = (tour: string) => {
    setFormData({ ...formData, tourName: tour });
    setShowTourSuggestions(false);
  };

  const filteredArtists = artistSuggestions.filter(a =>
    a.toLowerCase().includes(formData.artist.toLowerCase())
  ).slice(0, 5);

  const filteredTours = tourSuggestions.filter(t =>
    t.toLowerCase().includes(formData.tourName.toLowerCase())
  ).slice(0, 5);

  const handleDelete = (id: string) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedItem) return;

    try {
      await deleteConcert(selectedItem);
      setConcerts(concerts.filter(concert => concert.id !== selectedItem));
      toast({
        title: 'Success',
        description: 'Concert deleted successfully',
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

  const handleEdit = (concert: Concert) => {
    setFormData({
      artist: concert.artist,
      tourName: concert.tourName || '',
      city: concert.city,
      state: concert.state,
      country: concert.country,
      ticketUrl: concert.ticketUrl,
      imageUrl: concert.imageUrl,
      date: new Date(concert.date).toISOString().slice(0, 10),
      isFeatured: concert.isFeatured,
    });
    setImagePreview(concert.imageUrl);
    setImageFile(null);
    setSelectedItem(concert.id);
    setEditDialogOpen(true);
  };

  const handleAddNew = () => {
    setFormData({
      artist: '',
      tourName: '',
      city: '',
      state: '',
      country: 'US',
      ticketUrl: '',
      imageUrl: '',
      date: '',
      isFeatured: false,
    });
    setImagePreview(null);
    setImageFile(null);
    setSelectedItem(null);
    setShowArtistSuggestions(false);
    setShowTourSuggestions(false);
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

      const uploadResponse = await axios.post(`${API_URL}/concerts/upload`, file, {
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
    // Validate required fields
    if (!formData.artist || !formData.city || !formData.country || !formData.ticketUrl || !formData.date) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    // State is required only for US
    if (formData.country === 'US' && !formData.state) {
      toast({
        title: 'Error',
        description: 'State is required for US concerts',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const concertData = {
        artist: formData.artist,
        tourName: formData.tourName || null,
        city: formData.city,
        state: formData.state || null,
        country: formData.country,
        ticketUrl: formData.ticketUrl,
        imageUrl: formData.imageUrl || null,
        date: new Date(formData.date).toISOString(),
        isFeatured: formData.isFeatured,
        featuredOrder: null,
      };

      if (selectedItem) {
        // Update existing concert
        const updatedConcert = await updateConcert(selectedItem, concertData);
        setConcerts(concerts.map(concert => concert.id === selectedItem ? updatedConcert : concert));
        toast({
          title: 'Success',
          description: 'Concert updated successfully',
        });
      } else {
        // Create new concert
        const newConcert = await createConcert(concertData);
        setConcerts([newConcert, ...concerts]);
        toast({
          title: 'Success',
          description: 'Concert created successfully',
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

  const filteredConcerts = concerts.filter((item) =>
    item.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.tourName && item.tourName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Concerts Management</h1>
          <p className="text-muted-foreground mt-1">
            Add upcoming concerts and events
          </p>
        </div>
        <Button className="gap-2" onClick={handleAddNew}>
          <Plus className="h-4 w-4" />
          Add Concert
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by artist, city, or tour name..."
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
              <h3 className="text-lg font-semibold mb-2">Loading concerts...</h3>
            </div>
          ) : filteredConcerts.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No concerts found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try adjusting your search' : 'Get started by adding your first concert'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Poster</TableHead>
                  <TableHead>Artist</TableHead>
                  <TableHead>Tour/Show</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Featured</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredConcerts.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={`${item.artist} concert poster`}
                          className="w-12 h-16 object-cover rounded"
                          onError={(e) => {
                            const img = e.target as HTMLImageElement;
                            img.style.display = 'none';
                            const parent = img.parentElement;
                            if (parent) {
                              parent.innerHTML = '<div class="w-12 h-16 bg-gray-200 rounded flex items-center justify-center"><span class="text-xs text-gray-500">No Image</span></div>';
                            }
                          }}
                        />
                      ) : (
                        <div className="w-12 h-16 bg-gray-200 rounded flex items-center justify-center">
                          <Calendar className="h-6 w-6 text-gray-400" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{item.artist}</TableCell>
                    <TableCell>{item.tourName || '-'}</TableCell>
                    <TableCell>
                      {item.city}{item.state ? `, ${item.state}` : ''}, {item.country}
                    </TableCell>
                    <TableCell>{formatDate(item.date)}</TableCell>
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
            <DialogTitle>{selectedItem ? 'Edit Concert' : 'Add New Concert'}</DialogTitle>
            <DialogDescription>
              Fill in the concert details below
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="artist">Artist *</Label>
              <div className="relative">
                <Input
                  id="artist"
                  value={formData.artist}
                  onChange={(e) => handleArtistInputChange(e.target.value)}
                  onBlur={() => setTimeout(() => setShowArtistSuggestions(false), 200)}
                  onFocus={() => formData.artist && setShowArtistSuggestions(true)}
                  placeholder="Enter artist name"
                />
                {showArtistSuggestions && filteredArtists.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-40 overflow-y-auto">
                    {filteredArtists.map((artist, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
                        onClick={() => selectArtist(artist)}
                      >
                        {artist}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tourName">Tour/Show Name (Optional)</Label>
              <div className="relative">
                <Input
                  id="tourName"
                  value={formData.tourName}
                  onChange={(e) => handleTourInputChange(e.target.value)}
                  onBlur={() => setTimeout(() => setShowTourSuggestions(false), 200)}
                  onFocus={() => formData.tourName && setShowTourSuggestions(true)}
                  placeholder="Enter tour or show name"
                />
                {showTourSuggestions && filteredTours.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-40 overflow-y-auto">
                    {filteredTours.map((tour, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
                        onClick={() => selectTour(tour)}
                      >
                        {tour}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country *</Label>
              <Select
                value={formData.country}
                onValueChange={(value) => setFormData({ ...formData, country: value, state: value !== 'US' ? '' : formData.state })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRIES.map((country) => (
                    <SelectItem key={country.code} value={country.code}>
                      {country.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City *</Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="City"
                />
              </div>
              {formData.country === 'US' && (
                <div className="space-y-2">
                  <Label htmlFor="state">State *</Label>
                  <Input
                    id="state"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="State (e.g., CA, NY)"
                  />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="image">Concert Poster Image (Optional)</Label>
              <div className="space-y-2">
                {imagePreview ? (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Concert poster preview"
                      className="w-48 h-64 object-cover rounded-lg border"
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
                    <p className="mt-2 text-sm text-gray-600">Upload concert poster/promotional image (optional)</p>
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
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ticketUrl">Ticket URL *</Label>
              <Input
                id="ticketUrl"
                value={formData.ticketUrl}
                onChange={(e) => setFormData({ ...formData, ticketUrl: e.target.value })}
                placeholder="https://tickets.example.com/concert"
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
                <Label htmlFor="isFeatured">Featured Concert</Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Mark this concert as featured. Order can be managed in the Featured Concerts section.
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
                selectedItem ? 'Save Changes' : 'Add Concert'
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
              Are you sure you want to delete this concert? This action cannot be undone.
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

export default Concerts;
