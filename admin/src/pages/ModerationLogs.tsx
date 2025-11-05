import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Search, Eye, Loader2, Shield, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

const API_URL = import.meta.env.VITE_API_URL;

interface ModerationLog {
  id: string;
  userId: string;
  type: 'PRAYER_REQUEST' | 'PRAYER_MESSAGE';
  requestText: string;
  contextText: string | null;
  moderationTier: 1 | 2 | 3;
  aiReasoning: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    displayName: string;
    isBanned: boolean;
    moderationWarningCount: number;
  };
}

interface PaginatedResponse {
  logs: ModerationLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const ModerationLogs = () => {
  const [logs, setLogs] = useState<ModerationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [selectedLog, setSelectedLog] = useState<ModerationLog | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { toast } = useToast();

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const params: any = {
        page: 1,
        limit: 100,
      };

      if (tierFilter !== 'all') {
        params.tier = tierFilter;
      }

      if (typeFilter !== 'all') {
        params.type = typeFilter;
      }

      const response = await axios.get<PaginatedResponse>(`${API_URL}/admin/moderation-logs`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        params,
      });

      setLogs(response.data.logs);
    } catch (error: any) {
      console.error('Error fetching moderation logs:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to load moderation logs',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [tierFilter, typeFilter]);

  const handleViewDetails = (log: ModerationLog) => {
    setSelectedLog(log);
    setSheetOpen(true);
  };

  const getTierBadge = (tier: 1 | 2 | 3) => {
    switch (tier) {
      case 1:
        return (
          <Badge variant="outline" className="bg-success/10 text-success border-success/20 gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Approved
          </Badge>
        );
      case 2:
        return (
          <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20 gap-1">
            <AlertTriangle className="h-3 w-3" />
            Flagged
          </Badge>
        );
      case 3:
        return (
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
            <XCircle className="h-3 w-3" />
            Rejected
          </Badge>
        );
    }
  };

  const getTypeBadge = (type: 'PRAYER_REQUEST' | 'PRAYER_MESSAGE') => {
    if (type === 'PRAYER_REQUEST') {
      return (
        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
          Prayer Request
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
          Prayer Message
        </Badge>
      );
    }
  };

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.user.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.requestText.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Shield className="h-8 w-8" />
            Prayer Moderation Logs
          </h1>
          <p className="text-muted-foreground mt-1">
            View AI moderation decisions for prayer requests and encouragement messages
          </p>
        </div>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by email, name, or prayer text..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={tierFilter} onValueChange={setTierFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filter by tier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tiers</SelectItem>
                <SelectItem value="1">Tier 1 (Approved)</SelectItem>
                <SelectItem value="2">Tier 2 (Flagged)</SelectItem>
                <SelectItem value="3">Tier 3 (Rejected)</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="PRAYER_REQUEST">Prayer Requests</SelectItem>
                <SelectItem value="PRAYER_MESSAGE">Prayer Messages</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No moderation logs found</h3>
              <p className="text-muted-foreground">
                {searchQuery || tierFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Moderation logs will appear here when users submit prayer requests'}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Total:</span> {logs.length}
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span>Approved: {logs.filter((l) => l.moderationTier === 1).length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-warning" />
                  <span>Flagged: {logs.filter((l) => l.moderationTier === 2).length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-destructive" />
                  <span>Rejected: {logs.filter((l) => l.moderationTier === 3).length}</span>
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Text</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Warnings</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm">
                        {new Date(log.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{log.user.displayName}</div>
                          <div className="text-sm text-muted-foreground">{log.user.email}</div>
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(log.type)}</TableCell>
                      <TableCell className="max-w-md">
                        <div className="truncate" title={log.requestText}>
                          {log.requestText.substring(0, 80)}
                          {log.requestText.length > 80 && '...'}
                        </div>
                      </TableCell>
                      <TableCell>{getTierBadge(log.moderationTier)}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{log.user.moderationWarningCount}</Badge>
                      </TableCell>
                      <TableCell>
                        {log.user.isBanned ? (
                          <Badge variant="destructive">Banned</Badge>
                        ) : (
                          <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                            Active
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewDetails(log)}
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
            </>
          )}
        </CardContent>
      </Card>

      {/* Details Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto">
          {selectedLog && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Moderation Details
                </SheetTitle>
                <SheetDescription>
                  Submitted on {new Date(selectedLog.createdAt).toLocaleString()}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-6 mt-6">
                {/* Type Badge */}
                <div>
                  <h3 className="font-semibold mb-2">Content Type</h3>
                  <div className="flex items-center gap-2">
                    {getTypeBadge(selectedLog.type)}
                  </div>
                </div>

                {/* Tier Badge */}
                <div>
                  <h3 className="font-semibold mb-2">Moderation Decision</h3>
                  <div className="flex items-center gap-2">
                    {getTierBadge(selectedLog.moderationTier)}
                  </div>
                </div>

                {/* AI Reasoning */}
                {selectedLog.aiReasoning && (
                  <div>
                    <h3 className="font-semibold mb-2">AI Reasoning</h3>
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-sm">{selectedLog.aiReasoning}</p>
                    </div>
                  </div>
                )}

                {/* Context Text - Show for Prayer Messages */}
                {selectedLog.type === 'PRAYER_MESSAGE' && selectedLog.contextText && (
                  <div>
                    <h3 className="font-semibold mb-2">Original Prayer Request (Context)</h3>
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-sm whitespace-pre-wrap">{selectedLog.contextText}</p>
                    </div>
                  </div>
                )}

                {/* Prayer Text */}
                <div>
                  <h3 className="font-semibold mb-2">
                    {selectedLog.type === 'PRAYER_MESSAGE' ? 'Encouragement Message' : 'Prayer Request Text'}
                  </h3>
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">{selectedLog.requestText}</p>
                  </div>
                </div>

                {/* User Info */}
                <div>
                  <h3 className="font-semibold mb-2">User Information</h3>
                  <div className="space-y-2 p-4 bg-muted rounded-lg">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Name:</span>
                      <span className="text-sm">{selectedLog.user.displayName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Email:</span>
                      <span className="text-sm">{selectedLog.user.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Total Warnings:</span>
                      <Badge variant="secondary">{selectedLog.user.moderationWarningCount}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Account Status:</span>
                      {selectedLog.user.isBanned ? (
                        <Badge variant="destructive">Banned</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                          Active
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default ModerationLogs;
