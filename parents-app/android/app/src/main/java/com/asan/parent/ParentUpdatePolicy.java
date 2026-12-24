package com.asan.parent;

/** Only gate a Play-installed app when Play confirms a strictly newer eligible version. */
final class ParentUpdatePolicy {
    private ParentUpdatePolicy() {}

    static boolean requiresUpdate(boolean installedByPlay, boolean updateAvailable,
                                  long installedVersion, long offeredVersion) {
        return installedByPlay && updateAvailable && installedVersion > 0
                && offeredVersion > installedVersion;
    }
}
