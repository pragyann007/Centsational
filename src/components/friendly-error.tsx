import * as Clipboard from 'expo-clipboard';
import { AlertCircle, ChevronDown, ChevronUp, Copy, Download, RotateCcw, X } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { TactilePressable } from '@/components/tactile-pressable';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export interface FriendlyErrorPayload {
  title: string;
  message: string;
  supportCode?: string;
  onRetry?: () => void;
  onFallbackCsv?: () => void;
}

interface FriendlyErrorContextValue {
  showFriendlyError: (payload: FriendlyErrorPayload) => void;
  dismissFriendlyError: () => void;
}

const FriendlyErrorContext = createContext<FriendlyErrorContextValue>({
  showFriendlyError: () => {},
  dismissFriendlyError: () => {},
});

export function FriendlyErrorProvider({ children }: { children: React.ReactNode }) {
  const [error, setError] = useState<FriendlyErrorPayload | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [copied, setCopied] = useState(false);

  const showFriendlyError = useCallback((payload: FriendlyErrorPayload) => {
    setError(payload);
    setShowDetails(false);
    setCopied(false);
  }, []);

  const dismissFriendlyError = useCallback(() => {
    setError(null);
    setShowDetails(false);
    setCopied(false);
  }, []);

  const handleCopyCode = async () => {
    if (!error?.supportCode) return;
    try {
      await Clipboard.setStringAsync(error.supportCode);
      setCopied(true);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <FriendlyErrorContext value={{ showFriendlyError, dismissFriendlyError }}>
      {children}

      <Modal
        visible={Boolean(error)}
        transparent
        animationType="fade"
        onRequestClose={dismissFriendlyError}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.iconBox}>
                <AlertCircle size={18} color={colors.warning} strokeWidth={2.2} />
              </View>
              <TactilePressable
                onPress={dismissFriendlyError}
                hitSlop={10}
                accessibilityLabel="Dismiss"
                style={styles.closeBtn}>
                <X size={16} color={colors.textMuted} />
              </TactilePressable>
            </View>

            <Text style={styles.title}>{error?.title ?? 'Action paused'}</Text>
            <Text style={styles.message}>
              {error?.message ?? 'Something could not finish. Your local data is untouched.'}
            </Text>

            <View style={styles.actionsCol}>
              {error?.onRetry && (
                <TactilePressable
                  onPress={() => {
                    const retry = error.onRetry;
                    dismissFriendlyError();
                    retry?.();
                  }}
                  style={styles.primaryBtn}>
                  <RotateCcw size={15} color={colors.invertedText} strokeWidth={2.4} />
                  <Text style={styles.primaryBtnText}>Retry</Text>
                </TactilePressable>
              )}

              {error?.onFallbackCsv && (
                <TactilePressable
                  onPress={() => {
                    const fallback = error.onFallbackCsv;
                    dismissFriendlyError();
                    fallback?.();
                  }}
                  style={styles.secondaryBtn}>
                  <Download size={15} color={colors.text} strokeWidth={2.2} />
                  <Text style={styles.secondaryBtnText}>Export CSV instead</Text>
                </TactilePressable>
              )}

              <TactilePressable onPress={dismissFriendlyError} style={styles.ghostBtn}>
                <Text style={styles.ghostBtnText}>Dismiss</Text>
              </TactilePressable>
            </View>

            {error?.supportCode && (
              <View style={styles.detailsWrap}>
                <TactilePressable
                  onPress={() => setShowDetails((v) => !v)}
                  style={styles.detailsToggle}>
                  <Text style={styles.detailsToggleText}>Support details</Text>
                  {showDetails ? (
                    <ChevronUp size={14} color={colors.textMuted} />
                  ) : (
                    <ChevronDown size={14} color={colors.textMuted} />
                  )}
                </TactilePressable>

                {showDetails && (
                  <View style={styles.detailsBox}>
                    <Text style={styles.codeText}>Code: {error.supportCode}</Text>
                    <TactilePressable onPress={handleCopyCode} style={styles.copyBtn}>
                      <Copy size={12} color={colors.text} />
                      <Text style={styles.copyText}>
                        {copied ? 'Copied' : 'Copy support code'}
                      </Text>
                    </TactilePressable>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </FriendlyErrorContext>
  );
}

export function useFriendlyError(): FriendlyErrorContextValue {
  return useContext(FriendlyErrorContext);
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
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
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.warningBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h3,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
  },
  actionsCol: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryBtn: {
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    color: colors.invertedText,
  },
  secondaryBtn: {
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  ghostBtn: {
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.textMuted,
  },
  detailsWrap: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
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
    padding: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  copyText: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    color: colors.text,
  },
});
