import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius, spacing, typography } from '../constants/theme';
import { updateCustomLists } from '../native/adBlocker';

const MODES = [
  { key: 'blocked', label: 'Blocklist' },
  { key: 'allowed', label: 'Whitelist' },
];

const DOMAIN_PATTERN =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function normalizeDomain(raw) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\*\./, '')
    .replace(/\.$/, '');
}

export default function ListsScreen({
  blockedDomains,
  allowedDomains,
  setBlockedDomains,
  setAllowedDomains,
}) {
  const [mode, setMode] = useState('blocked');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const list = mode === 'blocked' ? blockedDomains : allowedDomains;

  const syncLists = async (nextBlocked, nextAllowed) => {
    setSaving(true);
    setError('');
    try {
      await updateCustomLists(nextBlocked, nextAllowed);
      setBlockedDomains(nextBlocked);
      setAllowedDomains(nextAllowed);
      return true;
    } catch (e) {
      setError(e?.message || 'Unable to update lists.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addDomain = async () => {
    const domain = normalizeDomain(input);
    if (!DOMAIN_PATTERN.test(domain)) {
      setError('Enter a valid domain, e.g. ads.example.com');
      return;
    }

    let nextBlocked = blockedDomains;
    let nextAllowed = allowedDomains;
    if (mode === 'blocked') {
      if (blockedDomains.includes(domain)) {
        setError('Domain is already in the blocklist.');
        return;
      }
      nextBlocked = [...blockedDomains, domain];
      nextAllowed = allowedDomains.filter(item => item !== domain);
    } else {
      if (allowedDomains.includes(domain)) {
        setError('Domain is already in the whitelist.');
        return;
      }
      nextAllowed = [...allowedDomains, domain];
      nextBlocked = blockedDomains.filter(item => item !== domain);
    }

    if (await syncLists(nextBlocked, nextAllowed)) {
      setInput('');
    }
  };

  const removeDomain = async domain => {
    if (saving) return;
    const nextBlocked =
      mode === 'blocked'
        ? blockedDomains.filter(item => item !== domain)
        : blockedDomains;
    const nextAllowed =
      mode === 'allowed'
        ? allowedDomains.filter(item => item !== domain)
        : allowedDomains;
    await syncLists(nextBlocked, nextAllowed);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.segment}>
        {MODES.map(item => {
          const active = item.key === mode;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                setMode(item.key);
                setError('');
              }}
              style={[styles.segmentItem, active && styles.segmentItemActive]}>
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          onSubmitEditing={addDomain}
          placeholder="ads.example.com"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          style={styles.input}
        />
        <Pressable
          onPress={addDomain}
          disabled={saving}
          style={({ pressed }) => [
            styles.addButton,
            (pressed || saving) && styles.pressed,
          ]}>
          <Text style={styles.addButtonText}>Add</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.listCard}>
        {list.length === 0 ? (
          <Text style={styles.empty}>
            {mode === 'blocked'
              ? 'No custom blocked domains yet.'
              : 'No whitelisted domains yet.'}
          </Text>
        ) : (
          list.map((domain, index) => (
            <View
              key={domain}
              style={[styles.row, index < list.length - 1 && styles.rowBorder]}>
              <Text style={styles.domain} numberOfLines={1}>
                {domain}
              </Text>
              <Pressable
                onPress={() => removeDomain(domain)}
                disabled={saving}
                hitSlop={8}
                style={({ pressed }) => pressed && styles.pressed}>
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xs,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  segmentItemActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    color: colors.textSecondary,
    fontSize: typography.body,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: colors.textPrimary,
  },
  inputRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  input: {
    flex: 1,
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    fontSize: typography.body,
  },
  addButton: {
    marginLeft: spacing.sm,
    height: 48,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  addButtonText: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
  error: {
    marginTop: spacing.sm,
    color: colors.danger,
    fontSize: typography.caption,
  },
  listCard: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  empty: {
    paddingVertical: spacing.lg,
    color: colors.textSecondary,
    fontSize: typography.body,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  domain: {
    flex: 1,
    marginRight: spacing.md,
    color: colors.textPrimary,
    fontSize: typography.body,
  },
  remove: {
    color: colors.danger,
    fontSize: typography.caption,
    fontWeight: '700',
  },
});
