import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/components/ThemeProvider";
import Login from "./pages/Login";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import News from "./pages/News";
import Features from "./pages/Features";
import Sermons from "./pages/Sermons";
import SermonsFeatured from "./pages/SermonsFeatured";
import Music from "./pages/Music";
import MusicFeatured from "./pages/MusicFeatured";
import LiveMusic from "./pages/LiveMusic";
import LiveMusicFeatured from "./pages/LiveMusicFeatured";
import Books from "./pages/Books";
import BooksFeatured from "./pages/BooksFeatured";
import Concerts from "./pages/Concerts";
import ConcertsFeatured from "./pages/ConcertsFeatured";
import Feed from "./pages/Feed";
import Users from "./pages/Users";
import Review from "./pages/Review";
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
              <Route path="news" element={<News />} />
              <Route path="features" element={<Features />} />
              <Route path="sermons" element={<Sermons />} />
              <Route path="sermons/featured" element={<SermonsFeatured />} />
              <Route path="music" element={<Music />} />
              <Route path="music/featured" element={<MusicFeatured />} />
              <Route path="live-music" element={<LiveMusic />} />
              <Route path="live-music/featured" element={<LiveMusicFeatured />} />
              <Route path="books" element={<Books />} />
              <Route path="books/featured" element={<BooksFeatured />} />
              <Route path="concerts" element={<Concerts />} />
              <Route path="concerts/featured" element={<ConcertsFeatured />} />
              <Route path="feed" element={<Feed />} />
              {/* COMMENTED OUT FOR MVP - Will be added post-launch */}
              {/* <Route path="podcasts" element={<Podcasts />} /> */}
              {/* <Route path="podcasts/featured" element={<PodcastsFeatured />} /> */}
              {/* <Route path="people" element={<People />} /> */}
              <Route path="users" element={<Users />} />
              <Route path="review" element={<Review />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
