import { parentOrigins, parentSocketTransports } from '../../session/parentOrigins.mjs';
import { bindSessionSocket } from '../../session/session';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  io,
} from "socket.io-client";

import "./ParentNotifications.css";

import {
  ArrowLeft,
  Bell,
  Car,
  CheckCircle2,
  CircleX,
  Clock3,
  Info,
  Route,
  School,
  ShieldCheck,
  UserRoundCheck,
  CheckCheck,
  RefreshCw,
} from "lucide-react";

import {
  API,
} from "../../api/api";

/* =========================================================
   SOCKET
========================================================= */

const SOCKET_URL = parentOrigins.socketOrigin;

/* =========================================================
   NOTIFICATIONS
========================================================= */

function Notifications({
  setTab,
  previousTab,
}) {
  /* =======================================================
     STATE
  ======================================================= */

  const [
    notifications,
    setNotifications,
  ] = useState([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState("");

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  /* =======================================================
     REFS
  ======================================================= */

  const socketRef =
    useRef(null);

  const audioRef =
    useRef(null);

  const isFirstLoad =
    useRef(true);

  /* =======================================================
     PARENT
  ======================================================= */

  const getParent =
    () => {
      try {
        return JSON.parse(
          localStorage.getItem(
            "parent"
          )
        );
      } catch {
        return null;
      }
    };

  /* =======================================================
     SOUND
  ======================================================= */

  useEffect(() => {
    audioRef.current =
      new Audio(
        "/notification.mp3"
      );

    const unlockAudio =
      () => {
        const audio =
          audioRef.current;

        if (audio) {
          audio.muted =
            true;

          audio
            .play()
            .then(
              () => {
                audio.pause();

                audio.currentTime =
                  0;

                audio.muted =
                  false;
              }
            )
            .catch(
              () => {}
            );
        }

        document.removeEventListener(
          "click",
          unlockAudio
        );
      };

    document.addEventListener(
      "click",
      unlockAudio
    );

    return () => {
      document.removeEventListener(
        "click",
        unlockAudio
      );
    };
  }, []);

  /* =======================================================
     PLAY SOUND
  ======================================================= */

  const playSound =
    () => {
      if (
        !audioRef.current
      ) {
        return;
      }

      audioRef.current.currentTime =
        0;

      audioRef.current
        .play()
        .catch(
          () => {}
        );
    };

  /* =======================================================
     FETCH NOTIFICATIONS
  ======================================================= */

  const fetchNotifications =
    async (
      silent = false
    ) => {
      try {
        if (!silent) {
          setLoading(
            true
          );
        } else {
          setRefreshing(
            true
          );
        }

        const parent =
          getParent();

        const parentId =
          parent?._id;

        if (
          !parentId
        ) {
          setError(
            "Parent details not found. Please login again."
          );

          return;
        }

        const res =
          await API.get(
            `/notifications/parent/${parentId}`
          );

        const data =
          Array.isArray(
            res.data?.data
          )
            ? res.data.data
            : [];

        const sorted =
          [...data].sort(
            (
              first,
              second
            ) =>
              new Date(
                second.createdAt ||
                  0
              ) -
              new Date(
                first.createdAt ||
                  0
              )
          );

        setNotifications(
          sorted
        );

        setError(
          ""
        );
      } catch (
        err
      ) {
        console.error(
          "Notification fetch error:",

          err?.response
            ?.data ||
            err
        );

        setError(
          err?.response
            ?.data
            ?.message ||
            "Failed to load notifications"
        );
      } finally {
        setLoading(
          false
        );

        setRefreshing(
          false
        );
      }
    };

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(() => {
    const load =
      async () => {
        await fetchNotifications();

        window.setTimeout(
          () => {
            isFirstLoad.current =
              false;
          },
          500
        );
      };

    load();
  }, []);

  /* =======================================================
     MARK ALL READ
  ======================================================= */

  const markAllRead =
    async () => {
      try {
        const parent =
          getParent();

        const parentId =
          parent?._id;

        if (
          !parentId
        ) {
          return;
        }

        await API.put(
          `/notifications/read-all?parentId=${parentId}`
        );

        setNotifications(
          (
            previous
          ) =>
            previous.map(
              (
                item
              ) => ({
                ...item,

                read:
                  true,
              })
            )
        );
      } catch (
        err
      ) {
        console.error(
          "Mark all read error:",

          err?.response
            ?.data ||
            err
        );
      }
    };

  /* =======================================================
     MARK INITIAL LIST AS READ
  ======================================================= */

  useEffect(() => {
    const parent =
      getParent();

    if (
      !parent?._id
    ) {
      return;
    }

    markAllRead();
  }, []);

  /* =======================================================
     SOCKET
  ======================================================= */

  useEffect(() => {
    const parent =
      getParent();

    if (
      !parent?._id
    ) {
      return;
    }

    const socket =
      io(
        SOCKET_URL,
        {
          transports: parentSocketTransports([
            "websocket",
          ]),

          reconnection:
            true,
        }
      );
    const unbindSessionSocket = bindSessionSocket(socket);

    socketRef.current =
      socket;

    /* =====================================================
       CONNECT
    ===================================================== */

    socket.on(
      "connect",

      () => {
        console.log(
          "Notifications socket connected:",
          socket.id
        );

        socket.emit(
          "join_parent",

          String(
            parent._id
          )
        );
      }
    );

    /* =====================================================
       RECEIVE NOTIFICATION
    ===================================================== */

    const handleNotification =
      (
        data
      ) => {
        if (
          !data?._id
        ) {
          return;
        }

        const notificationParent =
          typeof data?.parent ===
          "object"
            ? data.parent?._id
            : data?.parent;

        if (
          notificationParent &&
          String(
            notificationParent
          ) !==
            String(
              parent._id
            )
        ) {
          return;
        }

        setNotifications(
          (
            previous
          ) => {
            const exists =
              previous.some(
                (
                  item
                ) =>
                  item._id ===
                  data._id
              );

            if (
              exists
            ) {
              return previous;
            }

            if (
              !isFirstLoad.current
            ) {
              playSound();
            }

            return [
              {
                ...data,

                read:
                  false,

                createdAt:
                  data.createdAt ||
                  new Date()
                    .toISOString(),
              },

              ...previous,
            ];
          }
        );
      };

    socket.on(
      "notification",
      handleNotification
    );

    /* =====================================================
       CLEANUP
    ===================================================== */

    return () => {
      socket.off(
        "notification",
        handleNotification
      );

      unbindSessionSocket();
      socket.disconnect();

      socketRef.current =
        null;
    };
  }, []);

  /* =======================================================
     MARK SINGLE READ
  ======================================================= */

  const markAsRead =
    async (
      id
    ) => {
      const notification =
        notifications.find(
          (
            item
          ) =>
            item._id ===
            id
        );

      if (
        !notification ||
        notification.read
      ) {
        return;
      }

      try {
        await API.put(
          `/notifications/${id}/read`
        );

        setNotifications(
          (
            previous
          ) =>
            previous.map(
              (
                item
              ) =>
                item._id ===
                id
                  ? {
                      ...item,

                      read:
                        true,
                    }
                  : item
            )
        );
      } catch (
        err
      ) {
        console.error(
          "Mark notification read error:",

          err?.response
            ?.data ||
            err
        );
      }
    };

  /* =======================================================
     CLOSE / BACK
  ======================================================= */

  const handleBack =
    () => {
      if (
        previousTab &&
        previousTab !==
          "notifications"
      ) {
        setTab(
          previousTab
        );

        return;
      }

      setTab(
        "home"
      );
    };

  /* =======================================================
     GROUP NOTIFICATIONS
  ======================================================= */

  const groupedNotifications =
    useMemo(
      () => {
        const groups = {
          today: [],
          yesterday: [],
          earlier: [],
        };

        notifications.forEach(
          (
            notification
          ) => {
            const group =
              getDateGroup(
                notification.createdAt
              );

            groups[
              group
            ].push(
              notification
            );
          }
        );

        return groups;
      },
      [
        notifications,
      ]
    );

  /* =======================================================
     UNREAD
  ======================================================= */

  const unreadCount =
    notifications.filter(
      (
        item
      ) =>
        !item.read
    ).length;

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="parent-notifications">
      <div className="parent-notifications__shell">
        <header className="parent-notifications__header">
          <div className="parent-notifications__top">
            <button type="button" className="parent-notifications__control" onClick={handleBack} aria-label="Back">
              <ArrowLeft size={21} aria-hidden="true" />
            </button>
            <div className="parent-notifications__heading">
              <h1>Notifications</h1>
              <p className="parent-notifications__intro">Ride, safety and account updates.</p>
            </div>
            <button type="button" className="parent-notifications__control" disabled={refreshing}
              onClick={() => fetchNotifications(true)} aria-label="Refresh notifications">
              <RefreshCw size={19} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="parent-notifications__content">
          {!loading && !error && notifications.length > 0 && (
            <div className="parent-notifications__feed">
              <h2>Recent updates</h2>
              {unreadCount > 0 && (
                <button type="button" className="parent-notifications__read-all" onClick={markAllRead}>
                  <CheckCheck size={16} aria-hidden="true" /> Mark all read
                </button>
              )}
            </div>
          )}
          {loading ? (
            <div className="parent-notifications__state" role="status">
              <span className="parent-notifications__state-icon"><RefreshCw size={23} className="animate-spin" aria-hidden="true" /></span>
              <h2>Loading notifications</h2>
            </div>
          ) : error ? (
            <div className="parent-notifications__state">
              <div role="alert">
                <span className="parent-notifications__state-icon parent-notifications__state-icon--error"><Info size={24} aria-hidden="true" /></span>
                <h2>Couldn’t load notifications</h2>
                <p>{error}</p>
              </div>
              <button type="button" className="parent-notifications__retry" onClick={() => fetchNotifications()}>Try again</button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="parent-notifications__state">
              <span className="parent-notifications__state-icon"><Bell size={24} aria-hidden="true" /></span>
              <h2>You’re all caught up</h2>
              <p>New ride and safety updates will appear here.</p>
            </div>
          ) : (
            <div className="parent-notifications__groups">
              {[
                ["Today", groupedNotifications.today],
                ["Yesterday", groupedNotifications.yesterday],
                ["Earlier", groupedNotifications.earlier],
              ].filter(([, items]) => items.length > 0).map(([title, items]) => (
                <NotificationGroup key={title} title={title} items={items} markAsRead={markAsRead} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function NotificationGroup({ title, items, markAsRead }) {
  return (
    <section className="parent-notifications__group" aria-label={title}>
      <h3>{title} <span>{items.length}</span></h3>
      <ul className="parent-notifications__list">
        {items.map((notification) => (
          <li key={notification._id}><NotificationItem notification={notification} markAsRead={markAsRead} /></li>
        ))}
      </ul>
    </section>
  );
}

function NotificationItem({ notification, markAsRead }) {
  const { title, message, createdAt, read, child, childId } = notification;
  const { icon: Icon, iconBox } = getNotificationConfig(title, message);
  const time = formatNotificationTime(createdAt);

  return (
    <button
      type="button"
      className="parent-notifications__item"
      data-unread={!read}
      onClick={async () => {
        await markAsRead(notification._id);
        window.dispatchEvent(new CustomEvent("asan:notification-click", { detail: notification }));
      }}
    >
      <span className={"parent-notifications__item-icon " + iconBox} aria-hidden="true"><Icon size={20} strokeWidth={1.9} /></span>
      <span className="parent-notifications__item-body">
        <span className="parent-notifications__item-top">
          <strong>{title || "Notification"}</strong>
          {time && <span className="parent-notifications__time">{time}</span>}
        </span>
        <span className="parent-notifications__message">{message || "You have a new update."}</span>
        {(child?.name || childId || !read) && (
          <span className="parent-notifications__meta">
            {(child?.name || childId) && <span className="parent-notifications__child"><UserRoundCheck size={13} aria-hidden="true" />{child?.name || "Child update"}</span>}
            {!read && <span className="parent-notifications__new">New</span>}
          </span>
        )}
      </span>
    </button>
  );
}


/* =========================================================
   NOTIFICATION CONFIG
========================================================= */

function getNotificationConfig(
  title = "",
  message = ""
) {
  const value =
    `${title} ${message}`
      .toLowerCase();

  if (/cancelled|canceled|cancellation|withdrawn/.test(value)) {
    return { icon: CircleX, iconBox: "parent-notifications__icon--cancelled" };
  }
  if (/expired|expiry/.test(value)) {
    return { icon: Clock3, iconBox: "parent-notifications__icon--expired" };
  }

  /* =======================================================
     DRIVER
  ======================================================= */

  if (
    value.includes(
      "driver"
    )
  ) {
    return {
      icon:
        Car,

      iconBox:
        "bg-[#FFF0B8] text-black border-[#EACB69]",
    };
  }

  /* =======================================================
     PICKUP
  ======================================================= */

  if (
    value.includes(
      "pickup"
    ) ||
    value.includes(
      "picked up"
    )
  ) {
    return {
      icon:
        UserRoundCheck,

      iconBox:
        "bg-[#FFF6D7] text-black border-[#EED994]",
    };
  }

  /* =======================================================
     SCHOOL / HOME / REACHED
  ======================================================= */

  if (
    value.includes(
      "school"
    ) ||
    value.includes(
      "home"
    ) ||
    value.includes(
      "reached"
    )
  ) {
    return {
      icon:
        School,

      iconBox:
        "bg-[#FFF1C2] text-black border-[#E9CD76]",
    };
  }

  /* =======================================================
     ROUTE
  ======================================================= */

  if (
    value.includes(
      "route"
    )
  ) {
    return {
      icon:
        Route,

      iconBox:
        "bg-[#FFE7A0] text-black border-[#E7C762]",
    };
  }

  /* =======================================================
     DELAY
  ======================================================= */

  if (
    value.includes(
      "delay"
    ) ||
    value.includes(
      "traffic"
    ) ||
    value.includes(
      "late"
    )
  ) {
    return {
      icon:
        Clock3,

      iconBox:
        "bg-[#FFF1CF] text-black border-[#EED092]",
    };
  }

  /* =======================================================
     COMPLETED
  ======================================================= */

  if (
    value.includes(
      "complete"
    ) ||
    value.includes(
      "success"
    )
  ) {
    return {
      icon:
        CheckCircle2,

      iconBox:
        "bg-[#FFF7D9] text-black border-[#E9DAA1]",
    };
  }

  /* =======================================================
     SECURITY
  ======================================================= */

  if (
    value.includes(
      "verification"
    ) ||
    value.includes(
      "verified"
    ) ||
    value.includes(
      "security"
    )
  ) {
    return {
      icon:
        ShieldCheck,

      iconBox:
        "bg-[#FFF0BB] text-black border-[#E6CA70]",
    };
  }

  /* =======================================================
     DEFAULT
  ======================================================= */

  return {
    icon:
      Info,

    iconBox:
      "bg-[#FFF6D7] text-black border-[#EED994]",
  };
}

/* =========================================================
   DATE GROUP
========================================================= */

function getDateGroup(
  date
) {
  if (
    !date
  ) {
    return "earlier";
  }

  const value =
    new Date(
      date
    );

  if (
    Number.isNaN(
      value.getTime()
    )
  ) {
    return "earlier";
  }

  const today =
    new Date();

  const yesterday =
    new Date();

  yesterday.setDate(
    today.getDate() -
      1
  );

  if (
    isSameDay(
      value,
      today
    )
  ) {
    return "today";
  }

  if (
    isSameDay(
      value,
      yesterday
    )
  ) {
    return "yesterday";
  }

  return "earlier";
}

/* =========================================================
   SAME DAY
========================================================= */

function isSameDay(
  first,
  second
) {
  return (
    first.getDate() ===
      second.getDate() &&
    first.getMonth() ===
      second.getMonth() &&
    first.getFullYear() ===
      second.getFullYear()
  );
}

/* =========================================================
   FORMAT TIME
========================================================= */

function formatNotificationTime(
  date
) {
  if (
    !date
  ) {
    return "";
  }

  const value =
    new Date(
      date
    );

  if (
    Number.isNaN(
      value.getTime()
    )
  ) {
    return "";
  }

  return value.toLocaleTimeString(
    "en-IN",
    {
      hour:
        "numeric",

      minute:
        "2-digit",

      hour12:
        true,
    }
  );
}

export default Notifications;