import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/components/ThemeProvider";
import Login from "./pages/Login";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import Books from "./pages/Books";
import BooksFeatured from "./pages/BooksFeatured";
import Concerts from "./pages/Concerts";
import ConcertsFeatured from "./pages/ConcertsFeatured";
import Users from "./pages/Users";
import PrayerReports from "./pages/PrayerReports";
import ReviewStation from "./pages/ReviewStation";
import ModerationLogs from "./pages/ModerationLogs";
import AppNews from "./pages/AppNews";
import AppAttributions from "./pages/AppAttributions";
import Influencers from "./pages/Influencers";
import Whitelist from "./pages/Whitelist";
import ProtectedRoute from "./components/ProtectedRoute";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="light">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="books" element={<Books />} />
              <Route path="books/featured" element={<BooksFeatured />} />
              <Route path="concerts" element={<Concerts />} />
              <Route path="concerts/featured" element={<ConcertsFeatured />} />
              <Route path="users" element={<Users />} />
              <Route path="prayer-reports" element={<PrayerReports />} />
              <Route path="review-station" element={<ReviewStation />} />
              <Route path="moderation-logs" element={<ModerationLogs />} />
              <Route path="app-news" element={<AppNews />} />
              <Route path="app-attributions" element={<AppAttributions />} />
              <Route path="influencers" element={<Influencers />} />
              <Route path="whitelist" element={<Whitelist />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
