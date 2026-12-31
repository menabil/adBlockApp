import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing, typography } from '../constants/theme';
import {
  getStatus,
  requestVpnPermission,
  startVpn,
  stopVpn,
} from '../native/adBlocker';

export default function HomeScreen() {
  const [isRunning, setIsRunning] = useState(false);
  const [blockedCount, setBlockedCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refreshStatus = useCallback(async () => {
    try {
      const status = await getStatus();
      setIsRunning(Boolean(status?.isRunning));
      setBlockedCount(Number(status?.blockedCount) || 0);
    } catch (e) {
      setError(e?.message || 'Unable to read VPN status.');
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(refreshStatus, 2000);
    return () => clearInterval(timer);
  }, [isRunning, refreshStatus]);

  const toggleVpn = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (isRunning) {
        await stopVpn();
        setIsRunning(false);
        setBlockedCount(0);
      } else {
        const granted = await requestVpnPermission();
        if (!granted) {
          setError('VPN permission denied. Allow VPN access to enable filtering.');
          return;
        }
        await startVpn();
        setIsRunning(true);
        setBlockedCount(0);
      }
    } catch (e) {
      setError(e?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={[styles.badge, isRunning ? styles.badgeActive : styles.badgeInactive]}>
        <View style={[styles.badgeDot, isRunning && styles.badgeDotActive]} />
        <Text style={[styles.badgeText, isRunning && styles.badgeTextActive]}>
          {isRunning ? 'Active' : 'Inactive'}
        </Text>
      </View>

      <Pressable
        onPress={toggleVpn}
        disabled={busy}
        style={({ pressed }) => [
          styles.powerButton,
          isRunning && styles.powerButtonActive,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={isRunning ? 'Turn filtering off' : 'Turn filtering on'}>
        {busy ? (
          <ActivityIndicator color={isRunning ? colors.textPrimary : colors.primary} />
        ) : (
          <Text style={[styles.powerLabel, isRunning && styles.powerLabelActive]}>
            {isRunning ? 'ON' : 'OFF'}
          </Text>
        )}
      </Pressable>
      <Text style={styles.hint}>
        {isRunning ? 'Tap to stop filtering' : 'Tap to start filtering'}
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Blocked DNS queries</Text>
        <Text style={styles.count}>{blockedCount.toLocaleString()}</Text>
        <Text style={styles.cardHint}>
          {isRunning
            ? 'Ads and trackers stopped on this device'
            : 'Turn on the filter to start counting'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    padding: spacing.lg,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  badgeActive: {
    borderColor: colors.success,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
  },
  badgeInactive: {
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.textSecondary,
    marginRight: spacing.sm,
  },
  badgeDotActive: {
    backgroundColor: colors.success,
  },
  badgeText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  badgeTextActive: {
    color: colors.success,
  },
  powerButton: {
    width: 176,
    height: 176,
    borderRadius: radius.full,
    marginTop: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
  },
  powerButtonActive: {
    borderColor: colors.success,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
  },
  pressed: {
    opacity: 0.75,
  },
  powerLabel: {
    color: colors.textPrimary,
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: 1,
  },
  powerLabelActive: {
    color: colors.success,
  },
  hint: {
    marginTop: spacing.md,
    color: colors.textSecondary,
    fontSize: typography.body,
  },
  error: {
    marginTop: spacing.md,
    color: colors.danger,
    fontSize: typography.caption,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cardLabel: {
    color: colors.textSecondary,
    fontSize: typography.body,
    fontWeight: '600',
  },
  count: {
    marginTop: spacing.sm,
    color: colors.textPrimary,
    fontSize: 44,
    fontWeight: '800',
  },
  cardHint: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
    fontSize: typography.caption,
    textAlign: 'center',
  },
});
