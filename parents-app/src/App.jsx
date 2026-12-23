import { API } from "./api/api";
import { useLocation, useNavigate } from "react-router-dom";
import { androidBackDestination, shouldExitOnBack } from "./utils/androidBackNavigation";
import ConnectionNotice from "./components/ConnectionNotice";
import NotificationAccess, { requestExplainedPushPermission, requestExplainedWebPermission } from "./components/NotificationAccess";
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

import {
  Toast,
} from "@capacitor/toast";

import AppRoutes from "./routes/AppRoutes";

import {
  generateToken,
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
    let registrationListener =
      null;

    let registrationErrorListener =
      null;

    let receivedListener =
      null;

    let actionListener =
      null;

    let cancelled =
      false;

    const setupPushNotifications =
      async () => {
        /* =================================================
           NATIVE ANDROID / IOS
        ================================================= */

        if (
          Capacitor.isNativePlatform()
        ) {
          try {
            let permission =
              await PushNotifications
                .checkPermissions();

            if (
              permission.receive ===
              "prompt"
            ) {
              permission =
                await requestExplainedPushPermission(PushNotifications);
            }

            if (
              permission.receive !==
              "granted"
            ) {
              return;
            }

            /* ===============================================
               ANDROID CHANNEL
            =============================================== */

            try {
              await PushNotifications
                .createChannel({
                  id:
                    "default",

                  name:
                    "ASAN Notifications",

                  description:
                    "Parent trip and safety notifications",

                  importance:
                    5,

                  visibility:
                    0,

                  sound:
                    "default",
                });
            } catch (
              error
            ) {
              /*
                Channel creation is
                Android-specific.
              */

              console.debug(
                "Notification channel:",
                error
              );
            }

            /* ===============================================
               REGISTRATION LISTENER
            =============================================== */

            registrationListener =
              await PushNotifications
                .addListener(
                  "registration",

                  async (
                    token
                  ) => {
                    if (
                      cancelled
                    ) {
                      return;
                    }

                    const tokenValue =
                      token?.value
                        ?.trim();

                    if (
                      !tokenValue
                    ) {
                      return;
                    }

                    latestPushToken.current =
                      tokenValue;

                    localStorage.setItem(
                      "push_token",
                      tokenValue
                    );

                    if (
                      hasParentSession()
                    ) {
                      await saveTokenToBackend(
                        tokenValue
                      );
                    }
                  }
                );

            /* ===============================================
               REGISTRATION ERROR
            =============================================== */

            registrationErrorListener =
              await PushNotifications
                .addListener(
                  "registrationError",

                  (
                    error
                  ) => {
                    console.error(
                      "Push notification registration failed:",
                      error
                    );
                  }
                );

            /* ===============================================
               FOREGROUND NOTIFICATION
            =============================================== */

            receivedListener =
              await PushNotifications
                .addListener(
                  "pushNotificationReceived",

                  (
                    notification
                  ) => {
                    window.dispatchEvent(
                      new CustomEvent(
                        "asan:notification",
                        {
                          detail:
                            notification,
                        }
                      )
                    );
                  }
                );

            /* ===============================================
               NOTIFICATION CLICK
            =============================================== */

            actionListener =
              await PushNotifications
                .addListener(
                  "pushNotificationActionPerformed",

                  (
                    action
                  ) => {
                    window.dispatchEvent(
                      new CustomEvent(
                        "asan:notification-click",
                        {
                          detail:
                            action,
                        }
                      )
                    );
                  }
                );

            /* ===============================================
               REGISTER DEVICE
            =============================================== */

            await PushNotifications
              .register();
          } catch (
            error
          ) {
            console.error(
              "Native push setup failed:",
              error
            );
          }

          return;
        }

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

    setupPushNotifications();

    return () => {
      cancelled =
        true;

      registrationListener
        ?.remove?.();

      registrationErrorListener
        ?.remove?.();

      receivedListener
        ?.remove?.();

      actionListener
        ?.remove?.();
    };
  }, []);

  /* Native back has one active listener; never traverse arbitrary WebView history. */
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let listenerHandle;
    let releaseTimer;
    const resetExit = () => { lastBackPressRef.current = 0; };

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

        const now = Date.now();
        if (shouldExitOnBack(lastBackPressRef.current, now)) {
          resetExit();
          void CapacitorApp.exitApp().catch(() => {});
        } else {
          lastBackPressRef.current = now;
          void Toast.show({text:"Press back again to exit",duration:"short",position:"bottom"}).catch(() => {});
        }
      } catch (error) {
        resetExit();
        console.warn("Unable to navigate back", error);
      } finally {
        releaseTimer = window.setTimeout(() => { backProcessingRef.current = false; }, 250);
      }
    };

    // StrictMode can unmount before the native async registration finishes.
    // The late handle must be removed, not left to deliver duplicate events.
    CapacitorApp.addListener("backButton", onBack).then(handle => {
      if (disposed) void handle.remove();
      else listenerHandle = handle;
    }).catch(error => console.warn("Unable to register Android back button", error));
    document.addEventListener("pointerdown", resetExit, true);
    document.addEventListener("visibilitychange", resetExit);
    return () => {
      disposed = true;
      if (listenerHandle) void listenerHandle.remove();
      window.clearTimeout(releaseTimer);
      backProcessingRef.current = false;
      resetExit();
      document.removeEventListener("pointerdown", resetExit, true);
      document.removeEventListener("visibilitychange", resetExit);
    };
  }, []);

  useEffect(() => { lastBackPressRef.current = 0; }, [location.key]);

  /* =======================================================
     ROUTES
  ======================================================= */

  if (showOnboarding) {
    return (
      <Onboarding
        onComplete={completeOnboarding}
      />
    );
  }

  return (
    <><ConnectionNotice /><NotificationAccess role="parent" readNotification={(id) => API.put(`/notifications/${id}/read`)} /><AppRoutes /></>
  );
}

export default App;