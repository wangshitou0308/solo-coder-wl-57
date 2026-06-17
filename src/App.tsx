import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { ProjectListPage } from "@/pages/ProjectListPage";
import { EditorPage } from "@/pages/EditorPage";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<ProjectListPage />} />
        <Route path="/project/:projectId" element={<EditorPage />} />
      </Routes>
    </Router>
  );
}
