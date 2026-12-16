import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "./lib/auth";
import { isSupabaseConfigured } from "./lib/supabase";
import { showInternalNav } from "./lib/internalNav";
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
  NotInPrototypeModern,
  NotInPrototypeToday,
} from "./screens/placeholder/BeingBuilt";
import { MyTrainingModern } from "./screens/training/MyTraining.modern";
import { MyTrainingToday } from "./screens/training/MyTraining.today";
import { TakeTrainingModern } from "./screens/training/TakeTraining.modern";
import { TakeTrainingToday } from "./screens/training/TakeTraining.today";
import { CreateTrainingModern } from "./screens/training/CreateTraining.modern";
import { CreateTrainingToday } from "./screens/training/CreateTraining.today";
import { DashboardsModern } from "./screens/dashboards/Dashboards.modern";
import { DashboardsToday } from "./screens/dashboards/Dashboards.today";
import { WorkOrdersModern } from "./screens/workorders/WorkOrders.modern";
import { WorkOrdersToday } from "./screens/workorders/WorkOrders.today";
import { AlertsModern } from "./screens/alerts/Alerts.modern";
import { AlertsToday } from "./screens/alerts/Alerts.today";
import { ScheduleModern } from "./screens/schedule/Schedule.modern";
import { ScheduleToday } from "./screens/schedule/Schedule.today";
import { PeopleModern } from "./screens/people/People.modern";
import { PeopleToday } from "./screens/people/People.today";
import { InPersonModern } from "./screens/inperson/InPerson.modern";
import { InPersonToday } from "./screens/inperson/InPerson.today";
import { SopsModern } from "./screens/sops/Sops.modern";
import { SopPageModern } from "./screens/sops/SopPage";
import { SopsToday } from "./screens/sops/Sops.today";
import { AuditsModern } from "./screens/audits/Audits.modern";
import { AuditsToday } from "./screens/audits/Audits.today";
import { RewardsModern } from "./screens/rewards/Rewards.modern";
import { RewardsToday } from "./screens/rewards/Rewards.today";
import Catalog from "./pages/Catalog";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";

import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

const queryClient = new QueryClient();

/**
 * Screens that are built, by route path (src/demo/screens.ts). A build chat
 * adds its pair here. Every screen route is built.
 */
const BUILT: Record<string, { modern: JSX.Element; today: JSX.Element }> = {
  "/training": { modern: <MyTrainingModern />, today: <MyTrainingToday /> },
  "/training/:id": { modern: <TakeTrainingModern />, today: <TakeTrainingToday /> },
  "/training/new": { modern: <CreateTrainingModern />, today: <CreateTrainingToday /> },
  "/training/:id/edit": { modern: <CreateTrainingModern />, today: <CreateTrainingToday /> },
  "/dashboards": { modern: <DashboardsModern />, today: <DashboardsToday /> },
  "/work-orders": { modern: <WorkOrdersModern />, today: <WorkOrdersToday /> },
  "/alerts": { modern: <AlertsModern />, today: <AlertsToday /> },
  "/schedule": { modern: <ScheduleModern />, today: <ScheduleToday /> },
  "/people": { modern: <PeopleModern />, today: <PeopleToday /> },
  "/in-person": { modern: <InPersonModern />, today: <InPersonToday /> },
  "/sops": { modern: <SopsModern />, today: <SopsToday /> },
  "/sops/:id": { modern: <SopPageModern />, today: <SopsToday /> },
  "/audits": { modern: <AuditsModern />, today: <AuditsToday /> },
  "/rewards": { modern: <RewardsModern />, today: <RewardsToday /> },
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    {/* Light only on deployed builds (the dark theme is outside the base quote);
        the dev server keeps the toggle. */}
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme={showInternalNav ? undefined : "light"}>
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
                  {/* Every other screen route, from src/demo/screens.ts: the
                      built pair from BUILT above. */}
                  {SCREENS.filter((s) => s.path !== "/").map((s) => (
                    <Route
                      key={s.path}
                      path={s.path}
                      element={
                        <Screen
                          modern={BUILT[s.path]?.modern ?? <NotFound />}
                          today={BUILT[s.path]?.today ?? <NotFound />}
                        />
                      }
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
