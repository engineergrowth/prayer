import { useEffect, useState } from 'react';
import axios from 'axios';
import { Info, PenSquare, Trash2, Loader2 } from 'lucide-react';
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

interface AppAttribution {
  id: string;
  label: string;
  details: string;
  url?: string | null;
  sortOrder: number;
  isPublished: boolean;
}

const defaultAttributionForm = {
  label: '',
  details: '',
  url: '',
  sortOrder: 0,
  isPublished: true,
};

const AppAttributions = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<AppAttribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formData, setFormData] = useState(defaultAttributionForm);

  const fetchAttributions = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await axios.get(`${API_URL}/admin/app/attributions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(response.data.attributions ?? []);
    } catch (error: any) {
      console.error('Failed to fetch attributions:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to load credits',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttributions();
  }, []);

  const openCreateDialog = () => {
    setFormData(defaultAttributionForm);
    setSelectedId(null);
    setDialogOpen(true);
  };

  const openEditDialog = (item: AppAttribution) => {
    setFormData({
      label: item.label,
      details: item.details,
      url: item.url ?? '',
      sortOrder: item.sortOrder,
      isPublished: item.isPublished,
    });
    setSelectedId(item.id);
    setDialogOpen(true);
  };

  const submitForm = async () => {
    if (!formData.label.trim() || !formData.details.trim()) {
      toast({
        title: 'Missing fields',
        description: 'Label and details are required.',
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
        await axios.patch(`${API_URL}/admin/app/attributions/${selectedId}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast({ title: 'Attribution updated' });
      } else {
        await axios.post(`${API_URL}/admin/app/attributions`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast({ title: 'Attribution created' });
      }

      setDialogOpen(false);
      setSelectedId(null);
      await fetchAttributions();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to save attribution',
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

      await axios.delete(`${API_URL}/admin/app/attributions/${selectedId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast({ title: 'Attribution deleted' });
      setDeleteDialogOpen(false);
      setSelectedId(null);
      await fetchAttributions();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to delete attribution',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Credits & Attributions</h1>
          <p className="text-muted-foreground mt-1">
            Manage translation credits and partner acknowledgements.
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Info className="mr-2 h-4 w-4" />
          Add Attribution
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <CardTitle>Active Credits</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No attributions published yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Label</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell>
                      <p className="text-sm text-muted-foreground line-clamp-2">{item.details}</p>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.url ?? '—'}
                    </TableCell>
                    <TableCell>{item.sortOrder}</TableCell>
                    <TableCell>
                      {item.isPublished ? (
                        <span className="text-green-600 text-sm font-semibold">Published</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">Hidden</span>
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
            <DialogTitle>{selectedId ? 'Edit Attribution' : 'Add Attribution'}</DialogTitle>
            <DialogDescription>
              Provide credit lines required by translations and partners.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="label">Label</Label>
              <Input
                id="label"
                value={formData.label}
                onChange={(e) => setFormData({ ...formData, label: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="details">Details</Label>
              <Textarea
                id="details"
                rows={3}
                value={formData.details}
                onChange={(e) => setFormData({ ...formData, details: e.target.value })}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="url">URL</Label>
                <Input
                  id="url"
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  placeholder="https://"
                />
              </div>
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
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label>Published</Label>
                <p className="text-xs text-muted-foreground">
                  Visible in the app credits section when enabled.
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
            <DialogTitle>Delete attribution?</DialogTitle>
            <DialogDescription>
              This removes the credit from the app immediately.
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

export default AppAttributions;
