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
import { Plus, Search, Edit, Trash2, Shield, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface WhitelistEntry {
  id: string;
  email: string;
  reason: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const Whitelist = () => {
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    email: '',
    reason: '',
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  // API Functions
  const fetchWhitelist = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.get(`${API_URL}/whitelist/admin`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setWhitelist(response.data.whitelisted);
    } catch (error) {
      console.error('Failed to fetch whitelist:', error);
      toast({
        title: 'Error',
        description: 'Failed to load whitelist',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const addToWhitelist = async (data: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.post(`${API_URL}/whitelist/admin`, data, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.whitelisted;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to add to whitelist');
    }
  };

  const updateWhitelist = async (id: string, data: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.patch(`${API_URL}/whitelist/admin/${id}`, data, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.whitelisted;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to update whitelist');
    }
  };

  const removeFromWhitelist = async (id: string) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.delete(`${API_URL}/whitelist/admin/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to remove from whitelist');
    }
  };

  // Load whitelist on component mount
  useEffect(() => {
    fetchWhitelist();
  }, []);

  const handleDelete = (id: string) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedItem) return;

    try {
      await removeFromWhitelist(selectedItem);
      setWhitelist(whitelist.filter(entry => entry.id !== selectedItem));
      toast({
        title: 'Success',
        description: 'User removed from whitelist',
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

  const handleEdit = (entry: WhitelistEntry) => {
    setFormData({
      email: entry.email,
      reason: entry.reason || '',
    });
    setSelectedItem(entry.id);
    setEditDialogOpen(true);
  };

  const handleAddNew = () => {
    setFormData({
      email: '',
      reason: '',
    });
    setSelectedItem(null);
    setEditDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.email) {
      toast({
        title: 'Error',
        description: 'Please enter an email address',
        variant: 'destructive',
      });
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      toast({
        title: 'Error',
        description: 'Please enter a valid email address',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const data = {
        email: formData.email.toLowerCase().trim(),
        reason: formData.reason || undefined,
      };

      if (selectedItem) {
        // Update existing entry
        const updated = await updateWhitelist(selectedItem, { reason: data.reason });
        setWhitelist(whitelist.map(entry => entry.id === selectedItem ? updated : entry));
        toast({
          title: 'Success',
          description: 'Whitelist entry updated',
        });
      } else {
        // Add new entry
        const newEntry = await addToWhitelist(data);
        setWhitelist([newEntry, ...whitelist]);
        toast({
          title: 'Success',
          description: 'User added to whitelist',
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

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filteredWhitelist = whitelist.filter((item) =>
    item.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.reason && item.reason.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Subscription Whitelist</h1>
          <p className="text-muted-foreground mt-1">
            Bypass paywall for admins, partners, and testers
          </p>
        </div>
        <Button className="gap-2" onClick={handleAddNew}>
          <Plus className="h-4 w-4" />
          Add User
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by email or reason..."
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
              <h3 className="text-lg font-semibold mb-2">Loading whitelist...</h3>
            </div>
          ) : filteredWhitelist.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No whitelisted users</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'No matching users found' : 'Add users to bypass the paywall'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Added By</TableHead>
                  <TableHead>Added Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWhitelist.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.email}</TableCell>
                    <TableCell>
                      {item.reason ? (
                        <Badge variant="outline">{item.reason}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">No reason specified</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.createdBy || 'Unknown'}
                    </TableCell>
                    <TableCell className="text-sm">{formatDate(item.createdAt)}</TableCell>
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedItem ? 'Edit Whitelist Entry' : 'Add to Whitelist'}</DialogTitle>
            <DialogDescription>
              {selectedItem
                ? 'Update the reason for this whitelisted user'
                : 'Add a user to bypass the subscription paywall'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="user@example.com"
                disabled={!!selectedItem} // Can't change email when editing
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason (Optional)</Label>
              <Input
                id="reason"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="e.g., Team Member, Partner, Beta Tester"
              />
              <p className="text-xs text-muted-foreground">
                Why is this user being whitelisted?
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
                  {selectedItem ? 'Saving...' : 'Adding...'}
                </>
              ) : (
                selectedItem ? 'Save Changes' : 'Add to Whitelist'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Removal</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this user from the whitelist? They will need to subscribe to access the app.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Whitelist;
