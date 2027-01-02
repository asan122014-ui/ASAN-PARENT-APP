import { API } from "./api/api";
import { useLocation, useNavigate } from "react-router-dom";
import { androidBackDestination, shouldExitOnBack, EXIT_CONFIRM_MS, BACK_DEBOUNCE_MS } from "./utils/androidBackNavigation";
import ConnectionNotice from "./components/ConnectionNotice";
import ParentForegroundNotices from "./components/ParentAttendanceNotices";
import { readForegroundOwner } from "./utils/parentForegroundNotices";
import NotificationAccess, { requestExplainedWebPermission } from "./components/NotificationAccess";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Capacitor,
} from "@capacitor/core";

import {
  PushNotifications,
} from "@capacitor/push-notifications";

import {
  App as CapacitorApp,
} from "@capacitor/app";

import AppRoutes from "./routes/AppRoutes";

import {
  generateToken,
  subscribeForegroundMessages,
} from "./firebase";

import {
  saveParentFcmToken,
} from "./api/parentApi";

import Onboarding from "./components/Onboarding";

const ONBOARDING_KEY = "asanrides_onboarding_completed";

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    document.documentElement.classList.toggle("native-parent-app", Capacitor.isNativePlatform());
    return () => document.documentElement.classList.remove("native-parent-app");
  }, []);

  /* =======================================================
     ONBOARDING STATE
     Shows only once per installation.
     localStorage survives refresh/reopen, but is cleared
     when the Android app is uninstalled.
  ======================================================= */

  const [showOnboarding, setShowOnboarding] =
    useState(() => {
      try {
        return (
          localStorage.getItem(
            ONBOARDING_KEY
          ) !== "true"
        );
      } catch (error) {
        console.warn(
          "Unable to read onboarding state:",
          error
        );

        return true;
      }
    });

  const completeOnboarding = () => {
    try {
      localStorage.setItem(
        ONBOARDING_KEY,
        "true"
      );
    } catch (error) {
      console.warn(
        "Unable to save onboarding state:",
        error
      );
    }

    setShowOnboarding(false);

    // Your auth entry is "/".
    // After onboarding, AppRoutes will render Sign In / Sign Up.
    if (
      window.location.pathname !== "/"
    ) {
      window.history.replaceState(
        {},
        "",
        "/"
      );
    }
  };

  /* =======================================================
     PUSH TOKEN
  ======================================================= */

  const latestPushToken =
    useRef(null);

  /* =======================================================
     BACK BUTTON REFS
  ======================================================= */

  const lastBackPressRef =
    useRef(0);

  const backProcessingRef = useRef(false);
  const [exitPrompt, setExitPrompt] = useState(false);
  const exitPromptVisibleRef = useRef(false);
  const backContextRef = useRef({ navigate, showOnboarding });
  backContextRef.current = { navigate, showOnboarding };

  /* =======================================================
     CHECK ASAN PARENT SESSION
  ======================================================= */

  const hasParentSession =
    () => {
      const accessToken =
        localStorage.getItem(
          "accessToken"
        );

      const parent =
        localStorage.getItem(
          "parent"
        );

      return Boolean(
        accessToken &&
        parent
      );
    };

  /* =======================================================
     SAVE FCM TOKEN
  ======================================================= */

  const saveTokenToBackend =
    async (
      token
    ) => {
      if (
        !token ||
        !hasParentSession()
      ) {
        return;
      }

      try {
        await saveParentFcmToken(
          token
        );
      } catch (
        error
      ) {
        console.error(
          "Failed to save push notification token:",
          error?.response
            ?.data
            ?.message ||
            error?.message ||
            error
        );
      }
    };

  /* =======================================================
     PARENT AUTH EVENT
  ======================================================= */

  useEffect(() => {
    const handleParentAuthenticated =
      async () => {
        if (
          !latestPushToken.current
        ) {
          return;
        }

        await saveTokenToBackend(
          latestPushToken.current
        );
      };

    window.addEventListener(
      "asan:parent-authenticated",
      handleParentAuthenticated
    );

    return () => {
      window.removeEventListener(
        "asan:parent-authenticated",
        handleParentAuthenticated
      );
    };
  }, []);

  /* =======================================================
     PUSH NOTIFICATIONS
  ======================================================= */

  useEffect(() => {
    // New installations must complete terms and the permission review first.
    if (showOnboarding) return;
    let cancelled = false;
    let nativeBusy = false;
    let nativeActive = document.visibilityState !== "hidden";
    let stopWebMessages;
    let nativeListenersReady = false;
    let lastNativeRegistration = -Infinity;
    const nativeHandles = [];
    const isNative = Capacitor.isNativePlatform();

    async function retainHandle(handlePromise) {
      const handle = await handlePromise;
      if (cancelled) await handle.remove();
      else nativeHandles.push(handle);
      return handle;
    }

    async function registerNativePush() {
      if (cancelled || nativeBusy || !hasParentSession()) return;
      nativeBusy = true;
      try {
        const permission = await PushNotifications.checkPermissions();
        if (cancelled || permission.receive !== "granted") return;
        // Resume after a Settings grant and retry after temporary network errors.
        // Throttle real registration attempts, not denied-permission checks.
        if (performance.now() - lastNativeRegistration < 30000) return;
        if (!nativeListenersReady) {
          const setupHandles = [];
          async function add(event, callback) {
            const handle = await retainHandle(PushNotifications.addListener(event, callback));
            if (!cancelled) setupHandles.push(handle);
          }
          try {
            try {
              await PushNotifications.createChannel({
                id: "default", name: "ASAN Notifications",
                description: "Parent trip and safety notifications", importance: 5,
                visibility: 0, sound: "default",
              });
            } catch { /* iOS has no Android notification channel. */ }
            if (cancelled) return;
            await add("registration", async token => {
              if (cancelled) return;
              const tokenValue = token?.value?.trim();
              if (!tokenValue) return;
              latestPushToken.current = tokenValue;
              localStorage.setItem("push_token", tokenValue);
              if (hasParentSession()) await saveTokenToBackend(tokenValue);
            });
            if (cancelled) return;
            await add("registrationError", error => {
              if (!cancelled) console.error("Push notification registration failed:", error?.error || error?.message || "Unknown error");
            });
            if (cancelled) return;
            await add("pushNotificationReceived", async notification => {
              if (cancelled || !nativeActive || document.visibilityState === "hidden") return;
              const owner = readForegroundOwner(localStorage);
              if (!owner) return;
              try {
                const permission = await PushNotifications.checkPermissions();
                if (!cancelled && nativeActive && permission.receive === "granted"
                    && document.visibilityState !== "hidden" && readForegroundOwner(localStorage) === owner) {
                  window.dispatchEvent(new CustomEvent("asan:notification", { detail: notification }));
                }
              } catch { /* Keep the app usable if notification permission cannot be confirmed. */ }
            });
            if (cancelled) return;
            await add("pushNotificationActionPerformed", action => {
              if (!cancelled) window.dispatchEvent(new CustomEvent("asan:notification-click", { detail: action }));
            });
            if (cancelled) return;
            nativeListenersReady = true;
          } catch (error) {
            // A partial listener setup must not duplicate listeners on the next retry.
            for (const handle of setupHandles) {
              const index = nativeHandles.indexOf(handle);
              if (index !== -1) nativeHandles.splice(index, 1);
              await handle.remove().catch(() => {});
            }
            throw error;
          }
        }
        if (cancelled) return;
        lastNativeRegistration = performance.now();
        await PushNotifications.register();
      } catch (error) {
        if (!cancelled) console.error("Native push setup failed:", error?.message || "Unknown error");
      } finally {
        nativeBusy = false;
      }
    }

    const setupPushNotifications = async () => {
      if (isNative) return registerNativePush();
      if (!hasParentSession()) return;

        /* =================================================
           WEB PUSH
        ================================================= */

        try {
          if (await requestExplainedWebPermission() !== "granted") return;
          const token =
            await generateToken();

          if (
            cancelled ||
            !token
          ) {
            return;
          }

          latestPushToken.current =
            token;

          localStorage.setItem(
            "push_token",
            token
          );

          if (
            hasParentSession()
          ) {
            await saveTokenToBackend(
              token
            );
          }
        } catch (
          error
        ) {
          console.error(
            "Web push setup failed:",
            error
          );
        }
      };

    const retryNativePush = () => { void registerNativePush(); };
    const retryWebPush = () => { void setupPushNotifications(); };
    if (isNative) {
      void retainHandle(CapacitorApp.addListener("appStateChange", state => {
        nativeActive = state.isActive;
        if (state.isActive) retryNativePush();
      })).catch(() => {});
      window.addEventListener("online", retryNativePush);
      window.addEventListener("asan:parent-authenticated", retryNativePush);
    } else {
      // Firebase delivers visible web messages here, not in the background
      // service worker. Feed the same single banner queue as native FCM.
      window.addEventListener("asan:parent-authenticated", retryWebPush);
      void subscribeForegroundMessages(notification => {
        if (!cancelled && hasParentSession() && document.visibilityState !== "hidden"
            && "Notification" in window && Notification.permission === "granted") {
          window.dispatchEvent(new CustomEvent("asan:notification", { detail: notification }));
        }
      }).then(unsubscribe => {
        if (cancelled) unsubscribe();
        else stopWebMessages = unsubscribe;
      }).catch(() => {});
    }
    void setupPushNotifications();

    return () => {
      cancelled = true;
      stopWebMessages?.();
      window.removeEventListener("asan:parent-authenticated", retryWebPush);
      if (isNative) {
        window.removeEventListener("online", retryNativePush);
        window.removeEventListener("asan:parent-authenticated", retryNativePush);
        for (const handle of nativeHandles.splice(0)) void handle.remove().catch(() => {});
      }
    };
  }, [showOnboarding]);

  /* Native back has one active listener; never traverse arbitrary WebView history. */
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let listenerHandle;
    let releaseTimer;
    let promptTimer;
    const resetExit = () => {
      lastBackPressRef.current = 0;
      exitPromptVisibleRef.current = false;
      window.clearTimeout(promptTimer);
      if (!disposed) setExitPrompt(false);
    };

    const onBack = () => {
      if (disposed || backProcessingRef.current) return;
      backProcessingRef.current = true;
      try {
        let handled = false;
        const event = new CustomEvent("asan:android-back", {
          cancelable: true, detail: { handle: () => { handled = true; } },
        });
        window.dispatchEvent(event);
        if (handled || event.defaultPrevented) { resetExit(); return; }

        const context = backContextRef.current;
        const action = androidBackDestination({
          pathname: window.location.pathname,
          signedIn: hasParentSession(),
          activeTab: localStorage.getItem("activeTab"),
          onboarding: context.showOnboarding,
        });
        if (action.kind === "route") {
          resetExit();
          if (action.tab) {
            localStorage.setItem("activeTab", action.tab);
            localStorage.setItem("previousTab", "home");
          }
          // Replace the stale route rather than entering the sign-in or OS history.
          context.navigate(action.to, { replace: true });
          if (action.tab === "home") window.dispatchEvent(new CustomEvent("asan:reset-main-navigation"));
          return;
        }

        const now = performance.now();
        if (exitPromptVisibleRef.current && shouldExitOnBack(lastBackPressRef.current, now)) {
          resetExit();
          // A confirmed second Back closes the Activity, never its authenticated session.
          void CapacitorApp.exitApp().catch(error => {
            console.warn("Unable to exit Parent app", error);
          });
        } else {
          resetExit();
          lastBackPressRef.current = now;
          exitPromptVisibleRef.current = true;
          setExitPrompt(true);
          promptTimer = window.setTimeout(resetExit, EXIT_CONFIRM_MS);
        }
      } catch (error) {
        resetExit();
        console.warn("Unable to navigate back", error);
      } finally {
        releaseTimer = window.setTimeout(() => { backProcessingRef.current = false; }, BACK_DEBOUNCE_MS);
      }
    };

    // New Android builds deliver a single window event from MainActivity.
    // Retain the Capacitor listener for legacy installed builds.
    window.addEventListener("asan:native-back", onBack);
    // StrictMode can unmount before the native async registration finishes.
    // The late handle must be removed, not left to deliver duplicate events.
    CapacitorApp.addListener("backButton", onBack).then(handle => {
      if (disposed) void handle.remove();
      else listenerHandle = handle;
    }).catch(error => console.warn("Unable to register Android back button", error));
    // Edge-swipe Back may produce pointerdown without a click. Do not disarm it.
    const resetOnHidden = () => { if (document.hidden) resetExit(); };
    document.addEventListener("click", resetExit, true);
    document.addEventListener("visibilitychange", resetOnHidden);
    return () => {
      disposed = true;
      if (listenerHandle) void listenerHandle.remove();
      window.removeEventListener("asan:native-back", onBack);
      window.clearTimeout(releaseTimer);
      backProcessingRef.current = false;
      resetExit();
      document.removeEventListener("click", resetExit, true);
      document.removeEventListener("visibilitychange", resetOnHidden);
    };
  }, []);

  useEffect(() => {
    lastBackPressRef.current = 0;
    exitPromptVisibleRef.current = false;
    setExitPrompt(false);
  }, [location.key]);

  const exitNotice = exitPrompt && (
    <div role="status" aria-live="polite" className="asan-exit-notice">Press back again to exit</div>
  );

  /* =======================================================
     ROUTES
  ======================================================= */

  // The public policy is accessible even on a fresh installation.
  if (location.pathname === "/refund-and-cancellation") return <AppRoutes />;

  if (showOnboarding) {
    return (
      <><Onboarding
        onComplete={completeOnboarding}
      />{exitNotice}</>
    );
  }

  return (
    <><ConnectionNotice /><ParentForegroundNotices /><NotificationAccess role="parent" readNotification={(id) => API.put(`/notifications/${id}/read`)} /><AppRoutes />{exitNotice}</>
  );
}

export default App;