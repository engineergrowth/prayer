import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Plus, Search, Edit, Trash2, Rss, Loader2, Pin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

type FeedItemType = 'APP_NEWS' | 'CHRISTIAN_NEWS' | 'MUSIC_RELEASE' | 'BOOK_REVIEW' | 'CHURCH_HIGHLIGHT' | 'PEOPLE_HIGHLIGHT';

interface FeedItem {
  id: string;
  type: FeedItemType;
  title?: string | null;
  subtitle?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  youtubeUrl?: string | null;
  linkUrl?: string | null;
  linkText?: string | null;
  instagramUrl?: string | null;
  twitterUrl?: string | null;
  tiktokUrl?: string | null;
  facebookUrl?: string | null;
  websiteUrl?: string | null;
  iconName?: string | null;
  isFeatured: boolean;
  isPinned: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const FEED_TYPE_LABELS = {
  APP_NEWS: 'App News',
  CHRISTIAN_NEWS: 'Christian News',
  MUSIC_RELEASE: 'Music Release',
  BOOK_REVIEW: 'Book Review',
  CHURCH_HIGHLIGHT: 'Church Highlight',
  PEOPLE_HIGHLIGHT: 'People Highlight',
};

const ICON_OPTIONS = [
  'none', 'celebration', 'new_releases', 'update', 'notifications', 'star',
  'trending_up', 'info', 'campaign', 'rocket_launch'
];

const Feed = () => {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<FeedItem>>({
    type: 'APP_NEWS',
    title: '',
    subtitle: '',
    description: '',
    imageUrl: '',
    youtubeUrl: '',
    linkUrl: '',
    linkText: '',
    instagramUrl: '',
    twitterUrl: '',
    tiktokUrl: '',
    facebookUrl: '',
    websiteUrl: '',
    iconName: 'celebration',
    isFeatured: false,
    isPinned: false,
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/feed`);
      setItems(response.data.feedItems);
    } catch (error) {
      console.error('Failed to fetch feed items:', error);
      toast({
        title: 'Error',
        description: 'Failed to load feed items',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const createItem = async (data: Partial<FeedItem>) => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      await axios.post(`${API_URL}/feed`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });

      await fetchItems();
      toast({
        title: 'Success',
        description: 'Feed item created successfully',
      });
    } catch (error: any) {
      console.error('Failed to create item:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to create feed item',
        variant: 'destructive',
      });
      throw error;
    }
  };

  const updateItem = async (id: string, data: Partial<FeedItem>) => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      await axios.put(`${API_URL}/feed/${id}`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });

      await fetchItems();
      toast({
        title: 'Success',
        description: 'Feed item updated successfully',
      });
    } catch (error: any) {
      console.error('Failed to update item:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to update feed item',
        variant: 'destructive',
      });
      throw error;
    }
  };

  const deleteItem = async (id: string) => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      await axios.delete(`${API_URL}/feed/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      await fetchItems();
      toast({
        title: 'Success',
        description: 'Feed item deleted successfully',
      });
    } catch (error: any) {
      console.error('Failed to delete item:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete feed item',
        variant: 'destructive',
      });
    }
  };

  const handleOpenCreateDialog = () => {
    setFormData({
      type: 'APP_NEWS',
      title: '',
      subtitle: '',
      description: '',
      imageUrl: '',
      youtubeUrl: '',
      linkUrl: '',
      linkText: '',
      instagramUrl: '',
      twitterUrl: '',
      tiktokUrl: '',
      facebookUrl: '',
      websiteUrl: '',
      iconName: 'celebration',
      isFeatured: false,
      isPinned: false,
    });
    setSelectedItem(null);
    setEditDialogOpen(true);
  };

  const handleOpenEditDialog = (item: FeedItem) => {
    setFormData({
      type: item.type,
      title: item.title || '',
      subtitle: item.subtitle || '',
      description: item.description || '',
      imageUrl: item.imageUrl || '',
      youtubeUrl: item.youtubeUrl || '',
      linkUrl: item.linkUrl || '',
      linkText: item.linkText || '',
      instagramUrl: item.instagramUrl || '',
      twitterUrl: item.twitterUrl || '',
      tiktokUrl: item.tiktokUrl || '',
      facebookUrl: item.facebookUrl || '',
      websiteUrl: item.websiteUrl || '',
      iconName: item.iconName || 'celebration',
      isFeatured: item.isFeatured,
      isPinned: item.isPinned,
    });
    setSelectedItem(item.id);
    setEditDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      if (selectedItem) {
        await updateItem(selectedItem, formData);
      } else {
        await createItem(formData);
      }
      setEditDialogOpen(false);
    } catch (error) {
      // Error already handled in create/update functions
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (id: string) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (selectedItem) {
      await deleteItem(selectedItem);
      setDeleteDialogOpen(false);
      setSelectedItem(null);
    }
  };

  const filteredItems = items.filter((item) =>
    (item.title?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    item.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Dynamic form fields based on type
  const renderFormFields = () => {
    const type = formData.type;

    return (
      <>
        {/* Type selector */}
        <div className="space-y-2">
          <Label>Content Type</Label>
          <Select
            value={formData.type}
            onValueChange={(value: FeedItemType) => setFormData({ ...formData, type: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(FEED_TYPE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Title - optional */}
        <div className="space-y-2">
          <Label>Title</Label>
          <Input
            value={formData.title || ''}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder={
              type === 'MUSIC_RELEASE' ? 'Song name' :
              type === 'BOOK_REVIEW' ? 'Book title' :
              type === 'CHURCH_HIGHLIGHT' ? 'Church name' :
              type === 'PEOPLE_HIGHLIGHT' ? 'Person name' :
              'Title'
            }
          />
        </div>

        {/* Subtitle - for music artist, book author, church location, person title */}
        {(type === 'MUSIC_RELEASE' || type === 'BOOK_REVIEW' || type === 'CHURCH_HIGHLIGHT' || type === 'PEOPLE_HIGHLIGHT') && (
          <div className="space-y-2">
            <Label>
              {type === 'MUSIC_RELEASE' ? 'Artist' :
               type === 'BOOK_REVIEW' ? 'Author' :
               type === 'CHURCH_HIGHLIGHT' ? 'Location' :
               'Title/Role'}
            </Label>
            <Input
              value={formData.subtitle || ''}
              onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
              placeholder={
                type === 'MUSIC_RELEASE' ? 'Artist name' :
                type === 'BOOK_REVIEW' ? 'Author name' :
                type === 'CHURCH_HIGHLIGHT' ? 'City, State' :
                'Pastor & Author'
              }
            />
          </div>
        )}

        {/* Description */}
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={
              type === 'APP_NEWS' ? 'Short announcement' :
              type === 'MUSIC_RELEASE' ? 'Review or description' :
              type === 'BOOK_REVIEW' ? 'Book review' :
              'Description or bio'
            }
            rows={4}
          />
        </div>

        {/* Image URL - not for app news */}
        {type !== 'APP_NEWS' && (
          <div className="space-y-2">
            <Label>Image URL</Label>
            <Input
              value={formData.imageUrl || ''}
              onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
              placeholder={
                type === 'BOOK_REVIEW' ? 'Book cover URL' :
                type === 'PEOPLE_HIGHLIGHT' ? 'Headshot URL' :
                type === 'CHURCH_HIGHLIGHT' ? 'Church photo URL' :
                'Image URL'
              }
            />
          </div>
        )}

        {/* YouTube URL - only for music */}
        {type === 'MUSIC_RELEASE' && (
          <div className="space-y-2">
            <Label>YouTube URL *</Label>
            <Input
              value={formData.youtubeUrl || ''}
              onChange={(e) => setFormData({ ...formData, youtubeUrl: e.target.value })}
              placeholder="https://youtube.com/watch?v=..."
            />
          </div>
        )}

        {/* Icon - only for app news */}
        {type === 'APP_NEWS' && (
          <div className="space-y-2">
            <Label>Icon</Label>
            <Select
              value={formData.iconName || 'none'}
              onValueChange={(value) => setFormData({ ...formData, iconName: value === 'none' ? null : value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ICON_OPTIONS.map((icon) => (
                  <SelectItem key={icon} value={icon}>
                    {icon === 'none' ? 'No Icon' : icon}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Link URL and Text */}
        <div className="space-y-2">
          <Label>Link URL</Label>
          <Input
            value={formData.linkUrl || ''}
            onChange={(e) => setFormData({ ...formData, linkUrl: e.target.value })}
            placeholder="https://..."
          />
        </div>

        <div className="space-y-2">
          <Label>Link Button Text</Label>
          <Input
            value={formData.linkText || ''}
            onChange={(e) => setFormData({ ...formData, linkText: e.target.value })}
            placeholder={
              type === 'BOOK_REVIEW' ? 'Buy Now' :
              type === 'CHRISTIAN_NEWS' ? 'Read More' :
              type === 'CHURCH_HIGHLIGHT' ? 'Visit Website' :
              'Learn More'
            }
          />
        </div>

        {/* Social Links - for church and people highlights */}
        {(type === 'CHURCH_HIGHLIGHT' || type === 'PEOPLE_HIGHLIGHT') && (
          <>
            <div className="space-y-2">
              <Label>Website URL</Label>
              <Input
                value={formData.websiteUrl || ''}
                onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="space-y-2">
              <Label>Instagram URL</Label>
              <Input
                value={formData.instagramUrl || ''}
                onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                placeholder="https://instagram.com/..."
              />
            </div>

            <div className="space-y-2">
              <Label>Twitter URL</Label>
              <Input
                value={formData.twitterUrl || ''}
                onChange={(e) => setFormData({ ...formData, twitterUrl: e.target.value })}
                placeholder="https://twitter.com/..."
              />
            </div>

            <div className="space-y-2">
              <Label>TikTok URL</Label>
              <Input
                value={formData.tiktokUrl || ''}
                onChange={(e) => setFormData({ ...formData, tiktokUrl: e.target.value })}
                placeholder="https://tiktok.com/@..."
              />
            </div>

            <div className="space-y-2">
              <Label>Facebook URL</Label>
              <Input
                value={formData.facebookUrl || ''}
                onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/..."
              />
            </div>
          </>
        )}

        {/* Pin to top - only for app news */}
        {type === 'APP_NEWS' && (
          <div className="flex items-center space-x-2">
            <Switch
              checked={formData.isPinned || false}
              onCheckedChange={(checked) => setFormData({ ...formData, isPinned: checked })}
            />
            <Label>Pin to top (max 4)</Label>
          </div>
        )}

        {/* Featured */}
        <div className="flex items-center space-x-2">
          <Switch
            checked={formData.isFeatured || false}
            onCheckedChange={(checked) => setFormData({ ...formData, isFeatured: checked })}
          />
          <Label>Featured</Label>
        </div>
      </>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Feed Management</h1>
          <p className="text-muted-foreground">
            Manage app news and content feed
          </p>
        </div>
        <Button onClick={handleOpenCreateDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Add Feed Item
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search feed items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Rss className="h-5 w-5" />
            <span className="font-semibold">Feed Items ({filteredItems.length})</span>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Badge variant="outline">
                        {FEED_TYPE_LABELS[item.type]}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.title || '-'}
                      {item.isPinned && (
                        <Pin className="inline h-3 w-3 ml-1 text-primary" />
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground max-w-md truncate">
                      {item.description || '-'}
                    </TableCell>
                    <TableCell>
                      {item.isFeatured && (
                        <Badge variant="secondary">Featured</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {new Date(item.publishedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEditDialog(item)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteClick(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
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

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedItem ? 'Edit Feed Item' : 'Create Feed Item'}
            </DialogTitle>
            <DialogDescription>
              {selectedItem ? 'Update the feed item details' : 'Add a new item to the feed'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {renderFormFields()}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {selectedItem ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Feed Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this feed item? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Feed;
