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
import Launcher from "./pages/Home";
import { Screen, ViewLayout } from "./demo/ViewLayout";
import { SCREENS } from "./demo/screens";
import { HomeModern } from "./screens/home/Home.modern";
import { HomeToday } from "./screens/home/Home.today";
import { SignInModern } from "./screens/signin/SignIn.modern";
import { SignInToday } from "./screens/signin/SignIn.today";
import {
  BeingBuiltModern,
  BeingBuiltToday,
  NotInPrototypeModern,
  NotInPrototypeToday,
} from "./screens/placeholder/BeingBuilt";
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
                <Route path="/launcher" element={<Launcher />} />
                <Route path="/catalog" element={<Catalog />} />
                <Route path="/profile" element={<Profile />} />

                {/* BarnVista screens (plan/build-spec.md, section 4). One route
                    per screen; <Screen> picks the Today or the Modernized side
                    from the demo bar's switch, and ViewLayout supplies the
                    matching shell, the phone frame and the sign-in gate. */}
                <Route element={<ViewLayout />}>
                  <Route path="/sign-in" element={<Screen modern={<SignInModern />} today={<SignInToday />} />} />
                  <Route path="/" element={<Screen modern={<HomeModern />} today={<HomeToday />} />} />
                  <Route
                    path="/not-in-prototype"
                    element={<Screen modern={<NotInPrototypeModern />} today={<NotInPrototypeToday />} />}
                  />
                  {/* Routes owned by later build chats: "Being built" in both
                      views until the chat replaces the element with its screen
                      pair. Paths and owners come from src/demo/screens.ts. */}
                  {SCREENS.filter((s) => s.path !== "/").map((s) => (
                    <Route
                      key={s.path}
                      path={s.path}
                      element={<Screen modern={<BeingBuiltModern />} today={<BeingBuiltToday />} />}
                    />
                  ))}
                </Route>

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
