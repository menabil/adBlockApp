import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import TabBar from './src/components/TabBar';
import HomeScreen from './src/screens/HomeScreen';
import ListsScreen from './src/screens/ListsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { getCustomLists } from './src/native/adBlocker';
import { colors, spacing, typography } from './src/constants/theme';

function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [blockedDomains, setBlockedDomains] = useState([]);
  const [allowedDomains, setAllowedDomains] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getCustomLists()
      .then(lists => {
        if (cancelled || !lists) return;
        if (Array.isArray(lists.blocked)) setBlockedDomains(lists.blocked);
        if (Array.isArray(lists.allowed)) setAllowedDomains(lists.allowed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const renderScreen = () => {
    if (activeTab === 'lists') {
      return (
        <ListsScreen
          blockedDomains={blockedDomains}
          allowedDomains={allowedDomains}
          setBlockedDomains={setBlockedDomains}
          setAllowedDomains={setAllowedDomains}
        />
      );
    }
    if (activeTab === 'settings') {
      return <SettingsScreen />;
    }
    return <HomeScreen />;
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor={colors.background} />
        <View style={styles.header}>
          <Text style={styles.title}>AdBlocker</Text>
          <Text style={styles.subtitle}>Local DNS filter</Text>
        </View>
        <View style={styles.content}>{renderScreen()}</View>
        <TabBar activeTab={activeTab} onChange={setActiveTab} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.title,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.caption,
  },
  content: {
    flex: 1,
  },
});

export default App;
