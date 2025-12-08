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
import { Plus, Search, Edit, Trash2, Megaphone, Loader2, Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface Influencer {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    referrals: number;
    conversions: number;
  };
  stats?: {
    totalReferrals: number;
    totalConversions: number;
    activeTrials: number;
  };
}

interface Conversion {
  id: string;
  userId: string;
  signupDate: string;
  trialStartDate: string | null;
  conversionDate: string | null;
  subscriptionStatus: string;
  revenueCatEventType: string | null;
  productIdentifier: string | null;
  user: {
    email: string;
    displayName: string;
    createdAt: string;
  };
}

const API_URL = import.meta.env.VITE_API_URL;

const Influencers = () => {
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [conversionsDialogOpen, setConversionsDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [selectedInfluencer, setSelectedInfluencer] = useState<Influencer | null>(null);
  const [conversions, setConversions] = useState<Conversion[]>([]);
  const [loadingConversions, setLoadingConversions] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  // API Functions
  const fetchInfluencers = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.get(`${API_URL}/influencers/admin`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setInfluencers(response.data.influencers);
    } catch (error) {
      console.error('Failed to fetch influencers:', error);
      toast({
        title: 'Error',
        description: 'Failed to load influencers',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchConversions = async (influencerId: string) => {
    try {
      setLoadingConversions(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.get(`${API_URL}/influencers/admin/conversions/${influencerId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setConversions(response.data.conversions);
    } catch (error: any) {
      console.error('Failed to fetch conversions:', error);
      toast({
        title: 'Error',
        description: 'Failed to load conversions',
        variant: 'destructive',
      });
    } finally {
      setLoadingConversions(false);
    }
  };

  const createInfluencer = async (influencerData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.post(`${API_URL}/influencers/admin`, influencerData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.influencer;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to create influencer');
    }
  };

  const updateInfluencer = async (id: string, influencerData: any) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.patch(`${API_URL}/influencers/admin/${id}`, influencerData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.influencer;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to update influencer');
    }
  };

  const deleteInfluencer = async (id: string) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.delete(`${API_URL}/influencers/admin/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Failed to delete influencer');
    }
  };

  // Load influencers on component mount
  useEffect(() => {
    fetchInfluencers();
  }, []);

  const handleDelete = (id: string) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedItem) return;

    try {
      await deleteInfluencer(selectedItem);
      setInfluencers(influencers.filter(influencer => influencer.id !== selectedItem));
      toast({
        title: 'Success',
        description: 'Influencer deleted successfully',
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

  const handleEdit = (influencer: Influencer) => {
    setFormData({
      name: influencer.name,
      isActive: influencer.isActive,
    });
    setSelectedItem(influencer.id);
    setEditDialogOpen(true);
  };

  const handleAddNew = () => {
    setFormData({
      name: '',
      isActive: true,
    });
    setSelectedItem(null);
    setEditDialogOpen(true);
  };

  const handleViewConversions = async (influencer: Influencer) => {
    setSelectedInfluencer(influencer);
    setConversionsDialogOpen(true);
    await fetchConversions(influencer.id);
  };

  const handleSave = async () => {
    if (!formData.name) {
      toast({
        title: 'Error',
        description: 'Please enter an influencer name',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const influencerData = {
        name: formData.name,
        isActive: formData.isActive,
      };

      if (selectedItem) {
        // Update existing influencer
        const updatedInfluencer = await updateInfluencer(selectedItem, influencerData);
        // Refetch to get updated stats
        await fetchInfluencers();
        toast({
          title: 'Success',
          description: 'Influencer updated successfully',
        });
      } else {
        // Create new influencer
        const newInfluencer = await createInfluencer(influencerData);
        // Refetch to get all data with stats
        await fetchInfluencers();
        toast({
          title: 'Success',
          description: 'Influencer created successfully',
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

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge variant="default">Active</Badge>;
      case 'trial':
        return <Badge variant="secondary">Trial</Badge>;
      case 'cancelled':
        return <Badge variant="outline">Cancelled</Badge>;
      case 'expired':
        return <Badge variant="destructive">Expired</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filteredInfluencers = influencers.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Influencer Management</h1>
          <p className="text-muted-foreground mt-1">
            Track influencer referrals and conversions
          </p>
        </div>
        <Button className="gap-2" onClick={handleAddNew}>
          <Plus className="h-4 w-4" />
          Add Influencer
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name..."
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
              <h3 className="text-lg font-semibold mb-2">Loading influencers...</h3>
            </div>
          ) : filteredInfluencers.length === 0 ? (
            <div className="text-center py-12">
              <Megaphone className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No influencers found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try adjusting your search' : 'Get started by adding your first influencer'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Total Referrals</TableHead>
                  <TableHead>Conversions</TableHead>
                  <TableHead>Active Trials</TableHead>
                  <TableHead>Conversion Rate</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInfluencers.map((item) => {
                  const totalReferrals = item.stats?.totalReferrals || 0;
                  const totalConversions = item.stats?.totalConversions || 0;
                  const conversionRate = totalReferrals > 0
                    ? ((totalConversions / totalReferrals) * 100).toFixed(1)
                    : '0.0';

                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>
                        {item.isActive ? (
                          <Badge variant="default">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell>{totalReferrals}</TableCell>
                      <TableCell>{totalConversions}</TableCell>
                      <TableCell>{item.stats?.activeTrials || 0}</TableCell>
                      <TableCell>{conversionRate}%</TableCell>
                      <TableCell>{formatDate(item.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleViewConversions(item)}
                            title="View Conversions"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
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
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit/Add Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedItem ? 'Edit Influencer' : 'Add New Influencer'}</DialogTitle>
            <DialogDescription>
              Fill in the influencer details below
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter influencer name"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="isActive">Active Status</Label>
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Inactive influencers won't appear in the app's signup dropdown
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
                selectedItem ? 'Save Changes' : 'Add Influencer'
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
              Are you sure you want to delete this influencer? This action cannot be undone and will remove all associated referral data.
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

      {/* Conversions Dialog */}
      <Dialog open={conversionsDialogOpen} onOpenChange={setConversionsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Conversions for {selectedInfluencer?.name}
            </DialogTitle>
            <DialogDescription>
              View all referrals and their subscription status
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {loadingConversions ? (
              <div className="text-center py-12">
                <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
                <h3 className="text-lg font-semibold mb-2">Loading conversions...</h3>
              </div>
            ) : conversions.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No conversions yet for this influencer</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Signup Date</TableHead>
                    <TableHead>Trial Start</TableHead>
                    <TableHead>Conversion Date</TableHead>
                    <TableHead>Product</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {conversions.map((conversion) => (
                    <TableRow key={conversion.id}>
                      <TableCell className="font-medium">
                        {conversion.user?.displayName || 'Unknown'}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {conversion.user?.email || 'N/A'}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(conversion.subscriptionStatus)}
                      </TableCell>
                      <TableCell>{formatDate(conversion.signupDate)}</TableCell>
                      <TableCell>{formatDate(conversion.trialStartDate)}</TableCell>
                      <TableCell>
                        {conversion.conversionDate ? (
                          <span className="text-green-600 font-medium">
                            {formatDate(conversion.conversionDate)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Not converted</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {conversion.productIdentifier ? (
                          <Badge variant="outline">
                            {conversion.productIdentifier.includes('YEARLY') ? 'Yearly' : 'Monthly'}
                          </Badge>
                        ) : (
                          'N/A'
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConversionsDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Influencers;
