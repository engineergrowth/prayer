import { useEffect, useState } from 'react';
import axios from 'axios';
import { Megaphone, PenSquare, Trash2, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

const API_URL = import.meta.env.VITE_API_URL;

interface AppNewsItem {
  id: string;
  title: string;
  body: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
}

const defaultNewsForm = {
  title: '',
  body: '',
  ctaLabel: '',
  ctaUrl: '',
  sortOrder: 0,
  isPublished: true,
};

const AppNews = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<AppNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formData, setFormData] = useState(defaultNewsForm);

  const fetchNews = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await axios.get(`${API_URL}/admin/app/news`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(response.data.news ?? []);
    } catch (error: any) {
      console.error('Failed to fetch app news:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to load news',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const openCreateDialog = () => {
    setFormData(defaultNewsForm);
    setSelectedId(null);
    setDialogOpen(true);
  };

  const openEditDialog = (item: AppNewsItem) => {
    setFormData({
      title: item.title,
      body: item.body,
      ctaLabel: item.ctaLabel ?? '',
      ctaUrl: item.ctaUrl ?? '',
      sortOrder: item.sortOrder,
      isPublished: item.isPublished,
    });
    setSelectedId(item.id);
    setDialogOpen(true);
  };

  const submitForm = async () => {
    if (!formData.title.trim() || !formData.body.trim()) {
      toast({
        title: 'Missing fields',
        description: 'Title and body are required.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setSaving(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const payload = {
        ...formData,
        sortOrder: Number(formData.sortOrder) || 0,
      };

      if (selectedId) {
        await axios.patch(`${API_URL}/admin/app/news/${selectedId}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast({ title: 'News updated' });
      } else {
        await axios.post(`${API_URL}/admin/app/news`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast({ title: 'News created' });
      }

      setDialogOpen(false);
      setSelectedId(null);
      await fetchNews();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to save news',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!selectedId) return;
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      await axios.delete(`${API_URL}/admin/app/news/${selectedId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast({ title: 'News deleted' });
      setDeleteDialogOpen(false);
      setSelectedId(null);
      await fetchNews();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to delete news',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">App News & Updates</h1>
          <p className="text-muted-foreground mt-1">
            Publish release notes and announcements that appear in the More tab.
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Megaphone className="mr-2 h-4 w-4" />
          Add Update
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <CardTitle>Recent Updates</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No news published yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>CTA</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium">{item.title}</p>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {item.body}
                      </p>
                    </TableCell>
                    <TableCell>
                      {item.ctaLabel ? (
                        <div>
                          <p className="font-medium">{item.ctaLabel}</p>
                          <p className="text-xs text-muted-foreground">{item.ctaUrl}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{item.sortOrder}</TableCell>
                    <TableCell>
                      {item.isPublished ? (
                        <span className="text-green-600 text-sm font-semibold">Published</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">Draft</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => openEditDialog(item)}
                      >
                        <PenSquare className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="destructive"
                        onClick={() => {
                          setSelectedId(item.id);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedId ? 'Edit Update' : 'Add Update'}</DialogTitle>
            <DialogDescription>
              Create announcements that users see in the More tab of the app.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="body">Body</Label>
              <Textarea
                id="body"
                rows={4}
                value={formData.body}
                onChange={(e) => setFormData({ ...formData, body: e.target.value })}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="ctaLabel">CTA Label</Label>
                <Input
                  id="ctaLabel"
                  value={formData.ctaLabel}
                  onChange={(e) => setFormData({ ...formData, ctaLabel: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <Label htmlFor="ctaUrl">CTA URL</Label>
                <Input
                  id="ctaUrl"
                  value={formData.ctaUrl}
                  onChange={(e) => setFormData({ ...formData, ctaUrl: e.target.value })}
                  placeholder="https://example.com"
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="sortOrder">Sort Order</Label>
                <Input
                  id="sortOrder"
                  type="number"
                  value={formData.sortOrder}
                  onChange={(e) =>
                    setFormData({ ...formData, sortOrder: Number(e.target.value) })
                  }
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label>Published</Label>
                  <p className="text-xs text-muted-foreground">
                    Visible in the app when enabled.
                  </p>
                </div>
                <Switch
                  checked={formData.isPublished}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isPublished: checked })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitForm} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete update?</DialogTitle>
            <DialogDescription>
              This removes the update from the app immediately.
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

export default AppNews;
