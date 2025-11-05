import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Search, Eye, Users as UsersIcon, Loader2, AlertTriangle, Shield, Ban, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

const API_URL = import.meta.env.VITE_API_URL;

interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'USER' | 'ADMIN';
  isBanned: boolean;
  bannedAt: string | null;
  bannedReason: string | null;
  moderationWarningCount: number;
  createdAt: string;
  _count: {
    reflections: number;
    prayerRequests: number;
    reports: number;
    moderationLogs: number;
  };
}

interface UserDetails extends User {
  firebaseUid: string;
  canComment: boolean;
  commentBanReason: string | null;
  commentBannedAt: string | null;
  updatedAt: string;
}

interface ModerationLog {
  id: string;
  requestText: string;
  moderationTier: 1 | 2 | 3;
  aiReasoning: string | null;
  createdAt: string;
}

interface UserDetailsResponse {
  user: UserDetails;
  moderationLogs: ModerationLog[];
}

interface PaginatedResponse {
  users: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const Users = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserDetailsResponse | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const { toast } = useToast();

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.get<PaginatedResponse>(`${API_URL}/admin/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        params: {
          page: 1,
          limit: 100,
          search: searchQuery || undefined,
        },
      });

      setUsers(response.data.users);
    } catch (error: any) {
      console.error('Error fetching users:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to load users',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchUserDetails = async (userId: string) => {
    try {
      setDetailsLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.get<UserDetailsResponse>(
        `${API_URL}/admin/users/${userId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setSelectedUser(response.data);
      setSheetOpen(true);
    } catch (error: any) {
      console.error('Error fetching user details:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to load user details',
        variant: 'destructive',
      });
    } finally {
      setDetailsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSearch = () => {
    fetchUsers();
  };

  const handleBanUser = async () => {
    if (!selectedUser || !banReason.trim()) {
      toast({
        title: 'Error',
        description: 'Please provide a reason for banning this user',
        variant: 'destructive',
      });
      return;
    }

    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.post(
        `${API_URL}/admin/users/${selectedUser.user.id}/ban-from-report`,
        {
          reason: banReason,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast({
        title: 'Success',
        description: 'User has been banned successfully',
      });

      setBanDialogOpen(false);
      setBanReason('');
      setSheetOpen(false);
      setSelectedUser(null);
      await fetchUsers();
    } catch (error: any) {
      console.error('Error banning user:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to ban user',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnbanUser = async () => {
    if (!selectedUser) return;

    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.post(
        `${API_URL}/admin/users/${selectedUser.user.id}/unban`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast({
        title: 'Success',
        description: 'User has been unbanned successfully',
      });

      setSheetOpen(false);
      setSelectedUser(null);
      await fetchUsers();
    } catch (error: any) {
      console.error('Error unbanning user:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to unban user',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const getTierBadge = (tier: 1 | 2 | 3) => {
    switch (tier) {
      case 1:
        return <Badge variant="outline" className="bg-success/10 text-success border-success/20">Approved</Badge>;
      case 2:
        return <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">Flagged</Badge>;
      case 3:
        return <Badge variant="destructive">Rejected</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Users Management</h1>
          <p className="text-muted-foreground mt-1">
            View user accounts and moderation history
          </p>
        </div>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-9"
              />
            </div>
            <Button onClick={handleSearch}>Search</Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-12">
              <UsersIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No users found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try adjusting your search' : 'No users in the system yet'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Warnings</TableHead>
                  <TableHead>Activity</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{user.displayName}</div>
                        <div className="text-sm text-muted-foreground">{user.email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.isBanned ? (
                        <Badge variant="destructive">Banned</Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-success/10 text-success border-success/20"
                        >
                          Active
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {user.moderationWarningCount > 0 ? (
                        <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                          {user.moderationWarningCount}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">0</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      <div className="flex gap-3">
                        <span>{user._count.prayerRequests} prayers</span>
                        <span>{user._count.reflections} reflections</span>
                        <span>{user._count.moderationLogs} mods</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fetchUserDetails(user.id)}
                        disabled={detailsLoading}
                        className="gap-2"
                      >
                        <Eye className="h-4 w-4" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* User Details Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-3xl overflow-y-auto">
          {selectedUser && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <UsersIcon className="h-5 w-5" />
                  User Details
                </SheetTitle>
                <SheetDescription>
                  Member since {new Date(selectedUser.user.createdAt).toLocaleDateString()}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-6 mt-6">
                {/* User Info */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <UsersIcon className="h-4 w-4" />
                    Account Information
                  </h3>
                  <div className="space-y-2 p-4 bg-muted rounded-lg">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Name:</span>
                      <span className="text-sm">{selectedUser.user.displayName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Email:</span>
                      <span className="text-sm">{selectedUser.user.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Role:</span>
                      <Badge variant={selectedUser.user.role === 'ADMIN' ? 'default' : 'secondary'}>
                        {selectedUser.user.role}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Account Status:</span>
                      {selectedUser.user.isBanned ? (
                        <Badge variant="destructive">Banned</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                          Active
                        </Badge>
                      )}
                    </div>
                    {selectedUser.user.isBanned && selectedUser.user.bannedReason && (
                      <div className="pt-2 border-t">
                        <span className="text-sm font-medium">Ban Reason:</span>
                        <p className="text-sm text-muted-foreground mt-1">{selectedUser.user.bannedReason}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Admin Actions */}
                <div className="flex gap-3">
                  {selectedUser.user.isBanned ? (
                    <Button
                      onClick={handleUnbanUser}
                      disabled={actionLoading}
                      className="flex-1 gap-2"
                      variant="default"
                    >
                      {actionLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <UserCheck className="h-4 w-4" />
                      )}
                      Unban User
                    </Button>
                  ) : (
                    <Button
                      onClick={() => setBanDialogOpen(true)}
                      disabled={actionLoading}
                      className="flex-1 gap-2"
                      variant="destructive"
                    >
                      <Ban className="h-4 w-4" />
                      Ban User
                    </Button>
                  )}
                </div>

                {/* Moderation Stats */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Moderation Statistics
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{selectedUser.user.moderationWarningCount}</div>
                      <div className="text-sm text-muted-foreground">Total Warnings</div>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{selectedUser.moderationLogs.length}</div>
                      <div className="text-sm text-muted-foreground">Moderation Checks</div>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{selectedUser.user._count.prayerRequests}</div>
                      <div className="text-sm text-muted-foreground">Prayer Requests</div>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{selectedUser.user._count.reflections}</div>
                      <div className="text-sm text-muted-foreground">Reflections</div>
                    </div>
                  </div>
                </div>

                {/* Recent Moderation Logs */}
                {selectedUser.moderationLogs.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Recent Moderation History (Last 20)
                    </h3>
                    <div className="space-y-3">
                      {selectedUser.moderationLogs.map((log) => (
                        <div key={log.id} className="p-4 bg-muted rounded-lg space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {getTierBadge(log.moderationTier)}
                              <span className="text-sm text-muted-foreground">
                                {new Date(log.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          {log.aiReasoning && (
                            <p className="text-sm text-muted-foreground italic">{log.aiReasoning}</p>
                          )}
                          <p className="text-sm">&quot;{log.requestText.substring(0, 150)}{log.requestText.length > 150 && '...'}&quot;</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Ban User Dialog */}
      <Dialog open={banDialogOpen} onOpenChange={setBanDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-destructive" />
              Ban User
            </DialogTitle>
            <DialogDescription>
              This will prevent the user from creating prayer requests and praying for others.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="banReason">Ban Reason *</Label>
              <Textarea
                id="banReason"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Enter the reason for banning this user..."
                className="min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setBanDialogOpen(false);
                setBanReason('');
              }}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBanUser}
              disabled={actionLoading || !banReason.trim()}
            >
              {actionLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Banning...
                </>
              ) : (
                <>
                  <Ban className="h-4 w-4 mr-2" />
                  Ban User
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Users;
