import { Route, Routes } from "react-router-dom";
import { Issues } from "./pages/Issues";
import { Board } from "./pages/Board";
import { IssueDetailPage } from "./pages/IssueDetailPage";
import { Team } from "./pages/Team";
import { Tags } from "./pages/Tags";

export const FeedbackRoutes = () => (
  <Routes>
    <Route path="" element={<Issues />} />
    <Route path="board" element={<Board />} />
    <Route path="team" element={<Team />} />
    <Route path="tags" element={<Tags />} />
    <Route path=":key" element={<IssueDetailPage />} />
  </Routes>
);
