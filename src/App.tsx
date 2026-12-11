import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "./lib/auth";
import { isSupabaseConfigured } from "./lib/supabase";
import { GatedLayout } from "./components/GatedLayout";
import { ScrollToTop } from "./components/ScrollToTop";
import { FeedbackRoutes, FeedbackPreview } from "./features/feedback";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";

import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route element={<GatedLayout />}>
                {/* In-context feedback / issue tracker. With Supabase it's the
                    real, multi-user tracker; in demo mode it's a static preview
                    so the feature is still discoverable. */}
                {isSupabaseConfigured ? (
                  <Route path="/feedback/*" element={<FeedbackRoutes />} />
                ) : (
                  <Route path="/feedback" element={<FeedbackPreview />} />
                )}
                <Route path="/" element={<Home />} />
                <Route path="/catalog" element={<Catalog />} />
                <Route path="/profile" element={<Profile />} />

                {/* BarnVista screens are added here by the build chats (see
                    plan/build-spec.md). One route per screen; the Today /
                    Modernized switch picks which component renders. */}

                {/* ADD PROTOTYPE ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
