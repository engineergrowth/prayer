import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Search, Flag, Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// TODO: Replace with actual data from backend
const mockReports = [
  {
    id: 1,
    type: 'Comment',
    title: 'Inappropriate language in comment',
    reporter: 'user@example.com',
    reason: 'Offensive content',
    date: '2024-03-15',
    status: 'Pending',
    details: 'User reported offensive language in a comment on the sermon post.',
  },
  {
    id: 2,
    type: 'Content',
    title: 'Misleading news article',
    reporter: 'member@example.com',
    reason: 'Misinformation',
    date: '2024-03-14',
    status: 'Reviewed',
    details: 'Content flagged as potentially misleading or inaccurate.',
  },
  {
    id: 3,
    type: 'User',
    title: 'Spam behavior',
    reporter: 'admin@example.com',
    reason: 'Spam',
    date: '2024-03-13',
    status: 'Resolved',
    details: 'User repeatedly posting promotional content.',
  },
];

const Review = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<typeof mockReports[0] | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleViewDetails = (report: typeof mockReports[0]) => {
    setSelectedReport(report);
    setSheetOpen(true);
  };

  const filteredReports = mockReports.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.reporter.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.type.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending':
        return 'bg-warning/10 text-warning border-warning/20';
      case 'Reviewed':
        return 'bg-primary/10 text-primary border-primary/20';
      case 'Resolved':
        return 'bg-success/10 text-success border-success/20';
      default:
        return 'bg-muted';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports & Reviews</h1>
        <p className="text-muted-foreground mt-1">
          Review flagged content and user reports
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
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Reviewed">Reviewed</SelectItem>
                <SelectItem value="Resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredReports.length === 0 ? (
            <div className="text-center py-12">
              <Flag className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No reports found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'No reports or flags at this time'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Reporter</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono">#{item.id}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{item.type}</Badge>
                    </TableCell>
                    <TableCell className="font-medium max-w-xs truncate">
                      {item.title}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.reporter}
                    </TableCell>
                    <TableCell>{item.reason}</TableCell>
                    <TableCell>{item.date}</TableCell>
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
          <p className="text-sm text-muted-foreground mt-4 text-center">
            // TODO: Connect to backend API to fetch and manage reports
          </p>
        </CardContent>
      </Card>

      {/* Detail Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Report Details</SheetTitle>
            <SheetDescription>
              Review the details of this report
            </SheetDescription>
          </SheetHeader>
          {selectedReport && (
            <div className="space-y-6 mt-6">
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Report ID</h4>
                <p className="font-mono">#{selectedReport.id}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Type</h4>
                <Badge variant="outline">{selectedReport.type}</Badge>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Title</h4>
                <p>{selectedReport.title}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Reporter</h4>
                <p>{selectedReport.reporter}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Reason</h4>
                <p>{selectedReport.reason}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Date</h4>
                <p>{selectedReport.date}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Status</h4>
                <Badge variant="outline" className={getStatusColor(selectedReport.status)}>
                  {selectedReport.status}
                </Badge>
              </div>
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Details</h4>
                <p className="text-sm">{selectedReport.details}</p>
              </div>
              <div className="flex gap-2 pt-4">
                <Button variant="outline" className="flex-1">
                  Mark as Reviewed
                </Button>
                <Button className="flex-1">
                  Resolve
                </Button>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                // TODO: Connect actions to backend API
              </p>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Review;
