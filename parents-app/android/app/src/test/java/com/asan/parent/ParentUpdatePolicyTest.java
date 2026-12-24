package com.asan.parent;

import org.junit.Test;
import static org.junit.Assert.*;

public class ParentUpdatePolicyTest {
    @Test public void newerEligibleUpdateIsMandatory() {
        assertTrue(ParentUpdatePolicy.requiresUpdate(true, true, 17, 18));
    }
    @Test public void installedLatestVersionIsNotBlocked() {
        assertFalse(ParentUpdatePolicy.requiresUpdate(true, true, 17, 17));
    }
    @Test public void olderReleaseIsNotBlocked() {
        assertFalse(ParentUpdatePolicy.requiresUpdate(true, true, 17, 16));
    }
    @Test public void unknownOrUnavailableIsNotBlocked() {
        assertFalse(ParentUpdatePolicy.requiresUpdate(true, false, 17, 18));
    }
    @Test public void sideloadedInstallIsNotBlocked() {
        assertFalse(ParentUpdatePolicy.requiresUpdate(false, true, 17, 18));
    }
    @Test public void invalidVersionIsNotBlocked() {
        assertFalse(ParentUpdatePolicy.requiresUpdate(true, true, 0, 18));
        assertFalse(ParentUpdatePolicy.requiresUpdate(true, true, 17, -1));
    }
}
