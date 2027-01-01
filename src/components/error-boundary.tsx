import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { ChevronDown, ChevronUp, Copy, RotateCcw } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

interface ErrorBoundaryState {
  hasError: boolean;
  supportCode: string;
  showDetails: boolean;
  copied: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    supportCode: 'CEN-UI-01',
    showDetails: false,
    copied: false,
  };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    const code = `CEN-UI-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    return {
      hasError: true,
      supportCode: code,
      showDetails: false,
      copied: false,
    };
  }

  componentDidCatch(): void {
    // Intentionally suppressed from UI to avoid exposing raw stack traces
  }

  handleRetry = () => {
    this.setState({ hasError: false, showDetails: false, copied: false });
  };

  handleCopyCode = async () => {
    try {
      await Clipboard.setStringAsync(this.state.supportCode);
      this.setState({ copied: true });
    } catch {
      // Ignore clipboard failures
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root}>
        <View style={styles.card}>
          <Image
            source={require('@/images/app-icon-logo-icon-transparent-white.png')}
            style={styles.logo}
            contentFit="contain"
          />
          <Text style={styles.title}>Something hit a snag</Text>
          <Text style={styles.body}>
            Your local data is safe on this device. Tap below to refresh this screen.
          </Text>

          <Pressable onPress={this.handleRetry} style={styles.primaryBtn}>
            <RotateCcw size={16} color={colors.invertedText} strokeWidth={2.4} />
            <Text style={styles.primaryBtnText}>Try again</Text>
          </Pressable>

          <Pressable
            onPress={() => this.setState((s) => ({ showDetails: !s.showDetails }))}
            style={styles.detailsToggle}>
            <Text style={styles.detailsToggleText}>Support details</Text>
            {this.state.showDetails ? (
              <ChevronUp size={15} color={colors.textMuted} />
            ) : (
              <ChevronDown size={15} color={colors.textMuted} />
            )}
          </Pressable>

          {this.state.showDetails && (
            <View style={styles.detailsBox}>
              <Text style={styles.codeLabel}>Support code: {this.state.supportCode}</Text>
              <Pressable onPress={this.handleCopyCode} style={styles.copyBtn}>
                <Copy size={13} color={colors.text} />
                <Text style={styles.copyText}>
                  {this.state.copied ? 'Copied' : 'Copy support code'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#040507',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 44,
    height: 26,
  },
  title: {
    ...typography.h2,
    textAlign: 'center',
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  primaryBtn: {
    marginTop: spacing.xs,
    width: '100%',
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.invertedText,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  detailsToggleText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  detailsBox: {
    width: '100%',
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  codeLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  copyText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.text,
  },
});
