import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../constants/theme';

function InfoCard({ title, children, badge }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{title}</Text>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <InfoCard title="Private DNS conflict" badge="Important">
        <Text style={styles.body}>
          Android Private DNS (DNS-over-TLS) can bypass the local filter. Set
          Private DNS to Off in your Android network settings for best results.
        </Text>
      </InfoCard>

      <InfoCard title="Account & Sync" badge="Coming soon">
        <Text style={styles.body}>
          Optional sign-in and cross-device sync will be added later. The
          blocker works fully offline and does not require an account.
        </Text>
      </InfoCard>

      <InfoCard title="Limitation">
        <Text style={styles.body}>
          Local DNS filtering cannot block 100% of first-party in-app or video
          ads, such as ads inside YouTube or Facebook. Blocking some domains may
          also affect certain apps or websites.
        </Text>
      </InfoCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
  },
  card: {
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  cardTitle: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  badge: {
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  body: {
    color: colors.textSecondary,
    fontSize: typography.body,
    lineHeight: 20,
  },
});
