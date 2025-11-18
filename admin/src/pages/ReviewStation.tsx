import { useState, useEffect } from 'react';
import axios from 'axios';
import { getAuthToken } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { AlertTriangle, XCircle, CheckCircle2, AlertCircle, Ban, ShieldCheck, AlertOctagon } from 'lucide-react';
import { useToast } from '../hooks/use-toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

interface ModerationLog {
  id: string;
  userId: string;
  type: 'PRAYER_REQUEST' | 'PRAYER_MESSAGE';
  requestText: string;
  contextText: string | null;
  moderationTier: 1 | 2 | 3;
  aiReasoning: string | null;
  reviewed: boolean;
  createdAt: string;
  user: {
    id: string;
    email: string;
    displayName: string;
    isBanned: boolean;
    moderationWarningCount: number;
    bannedAt: string | null;
    bannedReason: string | null;
  };
}

export default function ReviewStation() {
  const [currentLog, setCurrentLog] = useState<ModerationLog | null>(null);
  const [queueCount, setQueueCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchNextLog();
  }, []);

  const fetchNextLog = async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await axios.get(`${API_URL}/admin/moderation-logs/unreviewed`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        params: {
          limit: 1, // Get one at a time
        },
      });

      if (response.data.logs && response.data.logs.length > 0) {
        setCurrentLog(response.data.logs[0]);
        setQueueCount(response.data.total);
      } else {
        setCurrentLog(null);
        setQueueCount(0);
      }
    } catch (error: any) {
      console.error('Error fetching next log:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to fetch next item',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (action: 'ban' | 'unban' | 'warn') => {
    if (!currentLog) return;

    try {
      setActionLoading(true);
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      await axios.post(
        `${API_URL}/admin/moderation-logs/${currentLog.id}/review`,
        { action },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast({
        title: 'Success',
        description: `User ${action}ned successfully. Loading next item...`,
      });

      // Load next item
      await fetchNextLog();
    } catch (error: any) {
      console.error('Error taking action:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || `Failed to ${action} user`,
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const getTierBadge = (tier: 1 | 2 | 3) => {
    switch (tier) {
      case 2:
        return (
          <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20 gap-1">
            <AlertTriangle className="h-3 w-3" />
            Tier 2: Flagged
          </Badge>
        );
      case 3:
        return (
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
            <XCircle className="h-3 w-3" />
            Tier 3: Banned
          </Badge>
        );
      default:
        return null;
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

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </div>
    );
  }

  if (!currentLog) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-success" />
              All Caught Up!
            </CardTitle>
            <CardDescription>
              There are no items pending review. Great work!
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <AlertOctagon className="h-8 w-8 text-warning" />
              Review Station
            </h1>
            <p className="text-muted-foreground mt-1">
              Review Tier 3 (banned) users and take action. Tier 2 (flagged) users are not banned and don't require review.
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-primary">{queueCount}</div>
            <div className="text-sm text-muted-foreground">items in queue</div>
          </div>
        </div>
      </div>

      {/* Main Review Card */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                {getTierBadge(currentLog.moderationTier)}
                {getTypeBadge(currentLog.type)}
              </div>
              <CardTitle className="text-xl">
                {currentLog.user.displayName}
              </CardTitle>
              <div className="space-y-1">
                <CardDescription>{currentLog.user.email}</CardDescription>
                <CardDescription className="flex items-center gap-2">
                  <span>Warnings: {currentLog.user.moderationWarningCount}</span>
                  {currentLog.user.isBanned && (
                    <Badge variant="destructive" className="gap-1">
                      <Ban className="h-3 w-3" />
                      Currently Banned
                    </Badge>
                  )}
                </CardDescription>
              </div>
            </div>
            <div className="text-sm text-muted-foreground">
              {new Date(currentLog.createdAt).toLocaleString()}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* AI Reasoning */}
          {currentLog.aiReasoning && (
            <div>
              <h3 className="font-semibold text-sm mb-2 flex items-center gap-1">
                <AlertCircle className="h-4 w-4" />
                AI Reasoning
              </h3>
              <div className="p-4 bg-muted/50 rounded-lg border">
                <p className="text-sm">{currentLog.aiReasoning}</p>
              </div>
            </div>
          )}

          {/* Context (for prayer messages) */}
          {currentLog.type === 'PRAYER_MESSAGE' && currentLog.contextText && (
            <div>
              <h3 className="font-semibold text-sm mb-2">Original Prayer Request (Context)</h3>
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm">{currentLog.contextText}</p>
              </div>
            </div>
          )}

          {/* Submitted Content */}
          <div>
            <h3 className="font-semibold text-sm mb-2">
              {currentLog.type === 'PRAYER_MESSAGE' ? 'Encouragement Message' : 'Prayer Request'}
            </h3>
            <div className="p-4 bg-destructive/5 rounded-lg border border-destructive/20">
              <p className="text-sm whitespace-pre-wrap">{currentLog.requestText}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4 border-t">
            <Button
              variant="destructive"
              onClick={() => handleAction('ban')}
              disabled={actionLoading}
              className="flex-1"
            >
              <Ban className="h-4 w-4 mr-2" />
              {currentLog.user.isBanned ? 'Confirm Ban' : 'Ban User'}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleAction('warn')}
              disabled={actionLoading}
              className="flex-1"
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Warn & Unban
            </Button>
            <Button
              variant="default"
              onClick={() => handleAction('unban')}
              disabled={actionLoading}
              className="flex-1 bg-success hover:bg-success/90"
            >
              <ShieldCheck className="h-4 w-4 mr-2" />
              Restore User
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Queue Info */}
      {queueCount > 1 && (
        <Card className="bg-muted/50">
          <CardContent className="py-4">
            <p className="text-sm text-muted-foreground text-center">
              {queueCount - 1} more {queueCount - 1 === 1 ? 'item' : 'items'} after this one
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
