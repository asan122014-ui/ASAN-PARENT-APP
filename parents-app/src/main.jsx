import "./layout/appViewport";
import { initializeSession } from './session/session';
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "leaflet/dist/leaflet.css"; // ✅ Leaflet CSS

import App from "./App";
import "./index.css";
import "./ParentSecondary.css";

document.getElementById('root').textContent = 'Restoring your session…';
initializeSession().finally(() => ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <div id="asan-app-scroll"><App /></div>
    </BrowserRouter>
  </React.StrictMode>
));