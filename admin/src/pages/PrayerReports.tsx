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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Search, Flag, Eye, Loader2, AlertTriangle, CheckCircle2, UserX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import axios from 'axios';
import { useToast } from '@/hooks/use-toast';
import { getAuthToken } from '@/lib/auth';

interface PrayerReport {
  id: string;
  requestId: string;
  reporterId: string;
  reason: string;
  description: string | null;
  status: 'PENDING' | 'REVIEWED' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  resolution: string | null;
  request: {
    id: string;
    details: string | null;
    status: string;
    user: {
      id: string;
      email: string;
      displayName: string;
    };
  };
  reporter: {
    id: string;
    email: string;
    displayName: string;
  };
}

const API_URL = import.meta.env.VITE_API_URL;

const REASON_LABELS: Record<string, string> = {
  INAPPROPRIATE_CONTENT: 'Inappropriate Content',
  SPAM_OR_ADVERTISING: 'Spam/Advertising',
  OFFENSIVE_LANGUAGE: 'Offensive Language',
  PERSONAL_ATTACKS: 'Personal Attacks',
  MEDICAL_ADVICE_REQUEST: 'Medical Advice',
  FINANCIAL_SOLICITATION: 'Financial Solicitation',
  POLITICAL_CONTENT: 'Political Content',
  OTHER: 'Other',
};

const PrayerReports = () => {
  const [reports, setReports] = useState<PrayerReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<PrayerReport | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [banReporterDialogOpen, setBanReporterDialogOpen] = useState(false);
  const [resolution, setResolution] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banReporterReason, setBanReporterReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [reporterFalseReportCount, setReporterFalseReportCount] = useState<number | null>(null);
  const [reporterWarningCount, setReporterWarningCount] = useState<number | null>(null);
  const { toast } = useToast();

  // Fetch reports
  const fetchReports = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const params: any = {};
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const response = await axios.get(`${API_URL}/admin/reports`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        params,
      });
      setReports(response.data.reports);
    } catch (error: any) {
      console.error('Failed to fetch reports:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to load reports',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter, searchQuery]);

  const handleViewDetails = (report: PrayerReport) => {
    setSelectedReport(report);
    setSheetOpen(true);
    // Fetch reporter false report count
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token) throw new Error('Not authenticated');
        const res = await axios.get(`${API_URL}/admin/users/${report.reporter.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setReporterFalseReportCount(res.data.falseReportCount ?? 0);
        setReporterWarningCount(res.data.user?.moderationWarningCount ?? null);
      } catch (e) {
        setReporterFalseReportCount(null);
        setReporterWarningCount(null);
      }
    })();
  };

  const handleResolveReport = async (status: 'REVIEWED' | 'RESOLVED' | 'DISMISSED') => {
    if (!selectedReport) return;

    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.post(
        `${API_URL}/admin/reports/${selectedReport.id}/resolve`,
        {
          status,
          resolution: resolution || undefined,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast({
        title: 'Success',
        description: `Report ${status.toLowerCase()} successfully`,
      });

      setResolveDialogOpen(false);
      setSheetOpen(false);
      setResolution('');
      setSelectedReport(null);
      await fetchReports();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to resolve report',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleWarnReporter = async () => {
    if (!selectedReport) return;
    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');
      await axios.post(
        `${API_URL}/admin/users/${selectedReport.reporter.id}/warn`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast({ title: 'Reporter warned', description: 'Warning has been recorded.' });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to warn reporter',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleBanReporter = async () => {
    if (!selectedReport || !banReporterReason.trim()) {
      toast({ title: 'Error', description: 'Please provide a ban reason', variant: 'destructive' });
      return;
    }

    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');
      await axios.post(
        `${API_URL}/admin/users/${selectedReport.reporter.id}/ban-from-report`,
        { reason: banReporterReason },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast({ title: 'Success', description: 'Reporter has been suspended from the prayer feature' });
      setBanReporterDialogOpen(false);
      setBanReporterReason('');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to ban reporter',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivatePrayer = async () => {
    if (!selectedReport) return;

    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.post(
        `${API_URL}/admin/prayer-requests/${selectedReport.requestId}/reactivate`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast({
        title: 'Success',
        description: 'Prayer request reactivated and returned to queue',
      });

      // Close the sheet and refresh
      setSheetOpen(false);
      setSelectedReport(null);
      await fetchReports();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to reactivate prayer request',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleBanUser = async () => {
    if (!selectedReport || !banReason.trim()) {
      toast({
        title: 'Error',
        description: 'Please provide a ban reason',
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
        `${API_URL}/admin/users/${selectedReport.request.user.id}/ban-from-report`,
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
        description: 'User has been suspended from the prayer feature',
      });

      setBanDialogOpen(false);
      setSheetOpen(false);
      setBanReason('');
      setSelectedReport(null);
      await fetchReports();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to ban user',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Search and status filtering are now handled on the backend - no client-side filtering needed

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'REVIEWED':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'RESOLVED':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'DISMISSED':
        return 'bg-gray-100 text-gray-800 border-gray-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Prayer Reports</h1>
        <p className="text-muted-foreground mt-1">
          Review reported prayer requests. Resolved reports are hidden by default.
        </p>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search reports..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="REVIEWED">Reviewed</SelectItem>
                <SelectItem value="RESOLVED">Resolved</SelectItem>
                <SelectItem value="DISMISSED">Dismissed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
              <h3 className="text-lg font-semibold mb-2">Loading reports...</h3>
            </div>
          ) : reports.length === 0 ? (
            <div className="text-center py-12">
              <Flag className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No reports found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'No prayer reports at this time'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Prayer Author</TableHead>
                  <TableHead>Prayer Content</TableHead>
                  <TableHead>Reporter</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="font-medium">{item.request.user.displayName}</div>
                      <div className="text-xs text-muted-foreground">{item.request.user.email}</div>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {item.request.details || '(No details provided)'}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{item.reporter.displayName}</div>
                      <div className="text-xs text-muted-foreground">{item.reporter.email}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {REASON_LABELS[item.reason] || item.reason}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(item.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusColor(item.status)}>
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleViewDetails(item)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detail Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Report Details</SheetTitle>
            <SheetDescription>
              Review and take action on this prayer report
            </SheetDescription>
          </SheetHeader>
          {selectedReport && (
            <div className="space-y-6 mt-6">
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Report ID</h4>
                <p className="font-mono text-xs">{selectedReport.id}</p>
              </div>

              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <h4 className="text-sm font-medium text-red-900 mb-2">Reported Prayer Request</h4>
                <p className="text-sm text-red-800">
                  {selectedReport.request.details || '(No details provided)'}
                </p>
                <div className="mt-2 pt-2 border-t border-red-200">
                  <p className="text-xs text-red-700">
                    <span className="font-medium">Author:</span> {selectedReport.request.user.displayName} ({selectedReport.request.user.email})
                  </p>
                  <p className="text-xs text-red-700 mt-1">
                    <span className="font-medium">Status:</span> {selectedReport.request.status}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Reported By</h4>
                <p className="text-sm">{selectedReport.reporter.displayName}</p>
                <p className="text-xs text-muted-foreground">{selectedReport.reporter.email}</p>
                <div className="mt-2">
                  <Badge variant="outline">
                    False reports dismissed: {reporterFalseReportCount ?? '—'}
                  </Badge>
                  <Badge variant="outline" className="ml-2">
                    Warnings: {reporterWarningCount ?? '—'}
                  </Badge>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Reason</h4>
                <Badge variant="outline">{REASON_LABELS[selectedReport.reason] || selectedReport.reason}</Badge>
              </div>

              {selectedReport.description && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">Additional Details</h4>
                  <p className="text-sm">{selectedReport.description}</p>
                </div>
              )}

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Reported On</h4>
                <p className="text-sm">{new Date(selectedReport.createdAt).toLocaleString()}</p>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Current Status</h4>
                <Badge variant="outline" className={getStatusColor(selectedReport.status)}>
                  {selectedReport.status}
                </Badge>
              </div>

              {selectedReport.reviewedAt && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">Reviewed At</h4>
                  <p className="text-sm">{new Date(selectedReport.reviewedAt).toLocaleString()}</p>
                </div>
              )}

              {selectedReport.resolution && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">Resolution Notes</h4>
                  <p className="text-sm">{selectedReport.resolution}</p>
                </div>
              )}

              <div className="flex flex-col gap-2 pt-4 border-t">
                <h4 className="text-sm font-semibold mb-2">Actions</h4>

                {selectedReport.request.status === 'CLOSED' && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleReactivatePrayer}
                    disabled={actionLoading}
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Reactivate Prayer (Return to Queue)
                  </Button>
                )}

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setResolveDialogOpen(true)}
                  disabled={actionLoading}
                >
                  <Flag className="mr-2 h-4 w-4" />
                  Resolve Report
                </Button>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleWarnReporter}
                  disabled={actionLoading}
                >
                  Warn Reporter
                </Button>

                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => setBanReporterDialogOpen(true)}
                  disabled={actionLoading}
                >
                  Ban Reporter from Prayer Feature
                </Button>

                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => setBanDialogOpen(true)}
                  disabled={actionLoading}
                >
                  <UserX className="mr-2 h-4 w-4" />
                  Ban User from Prayer Feature
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Resolve Report Dialog */}
      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Report</DialogTitle>
            <DialogDescription>
              Choose how to resolve this prayer report
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="resolution">Resolution Notes (Optional)</Label>
              <Textarea
                id="resolution"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                placeholder="Add any notes about your decision..."
                rows={4}
              />
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => handleResolveReport('DISMISSED')}
              disabled={actionLoading}
            >
              Dismiss (False Report)
            </Button>
            <Button
              variant="outline"
              onClick={() => handleResolveReport('REVIEWED')}
              disabled={actionLoading}
            >
              Mark as Reviewed
            </Button>
            <Button
              onClick={() => handleResolveReport('RESOLVED')}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Resolving...
                </>
              ) : (
                'Resolve'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ban User Dialog */}
      <Dialog open={banDialogOpen} onOpenChange={setBanDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban User from Prayer Feature</DialogTitle>
            <DialogDescription>
              This will suspend the user from both creating prayer requests AND praying for others.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-yellow-900">Warning</p>
                  <p className="text-sm text-yellow-800 mt-1">
                    This action will completely suspend{' '}
                    <span className="font-semibold">
                      {selectedReport?.request.user.displayName}
                    </span>{' '}
                    from using the prayer feature (both requesting prayer and praying for others).
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="banReason">Ban Reason *</Label>
              <Textarea
                id="banReason"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Explain why this user is being banned from the prayer feature..."
                rows={4}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBanDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBanUser}
              disabled={actionLoading || !banReason.trim()}
            >
              {actionLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Banning...
                </>
              ) : (
                <>
                  <UserX className="mr-2 h-4 w-4" />
                  Ban User
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ban Reporter Dialog */}
      <Dialog open={banReporterDialogOpen} onOpenChange={setBanReporterDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban Reporter from Prayer Feature</DialogTitle>
            <DialogDescription>
              This will suspend the reporter from both creating prayer requests AND praying for others.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-yellow-900">Warning</p>
                  <p className="text-sm text-yellow-800 mt-1">
                    This action will suspend{' '}
                    <span className="font-semibold">
                      {selectedReport?.reporter.displayName}
                    </span>{' '}
                    from using the prayer feature.
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="banReporterReason">Ban Reason *</Label>
              <Textarea
                id="banReporterReason"
                value={banReporterReason}
                onChange={(e) => setBanReporterReason(e.target.value)}
                placeholder="Explain why this reporter is being banned..."
                rows={4}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBanReporterDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBanReporter}
              disabled={actionLoading || !banReporterReason.trim()}
            >
              {actionLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Banning...
                </>
              ) : (
                <>
                  <UserX className="mr-2 h-4 w-4" />
                  Ban Reporter
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PrayerReports;
