import "./layout/appViewport";
import { initializeSession } from "./session/session";
import { Capacitor } from "@capacitor/core";
import { prepareNativeDashboardLaunch } from "./utils/nativeDashboardLaunch";
import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "leaflet/dist/leaflet.css";

import App from "./App";
import "./index.css";
import "./ParentSecondary.css";

function signal(name) {
  window.dispatchEvent(new Event(name));
}

function BootReady({ children }) {
  useEffect(() => { signal("asan:boot-ready"); }, []);
  return children;
}

class AppRenderBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    signal("asan:boot-error");
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

async function start() {
  try {
    await initializeSession();
    prepareNativeDashboardLaunch({
      isNative: Capacitor.isNativePlatform(),
      storage: localStorage,
      history: window.history,
    });
    ReactDOM.createRoot(document.getElementById("root")).render(
      <React.StrictMode>
        <AppRenderBoundary>
          <BootReady>
            <BrowserRouter>
              <div id="asan-app-scroll"><App /></div>
            </BrowserRouter>
          </BootReady>
        </AppRenderBoundary>
      </React.StrictMode>
    );
  } catch {
    signal("asan:boot-error");
  }
}

start();